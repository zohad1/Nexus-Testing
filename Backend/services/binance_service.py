"""
NEXUS Binance Integration Service
Connects to Binance Testnet using user API keys.
Fetches portfolio, balances, trades, and places orders.
"""
from binance.client import Client
from binance.exceptions import BinanceAPIException, BinanceOrderException
from sqlalchemy.orm import Session
from models.exchange import ExchangeConnection, TradeOrder
from utils.encryption import encrypt_value, decrypt_value, mask_api_key
from datetime import datetime
from typing import Optional
import json
import logging

logger = logging.getLogger("nexus.binance")

# Testnet base URLs
TESTNET_API_URL    = "https://testnet.binance.vision/api"
TESTNET_STREAM_URL = "wss://testnet.binance.vision/ws"

# Coins NEXUS tracks — Binance symbols
NEXUS_SYMBOLS = {
    "BTC":  "BTCUSDT",
    "ETH":  "ETHUSDT",
    "BNB":  "BNBUSDT",
    "SOL":  "SOLUSDT",
    "ADA":  "ADAUSDT",
    "XRP":  "XRPUSDT",
    "DOGE": "DOGEUSDT",
    "AVAX": "AVAXUSDT",
    "LINK": "LINKUSDT",
}


def get_binance_client(api_key: str, secret_key: str) -> Client:
    """
    Create a Binance testnet client.
    Always uses testnet — never real money.
    """
    client = Client(
        api_key    = api_key,
        api_secret = secret_key,
        testnet    = True,
    )
    return client


def save_api_keys(
    db:         Session,
    user_id:    int,
    api_key:    str,
    secret_key: str,
) -> dict:
    """
    Save encrypted Binance API keys for a user.
    Tests the connection before saving.
    Returns success status.
    """
    # Test the connection first
    try:
        client = get_binance_client(api_key, secret_key)
        account = client.get_account()
        account_type = account.get("accountType", "SPOT")
    except BinanceAPIException as e:
        msg = e.message or str(e)
        if e.status_code == 401:
            if "-2015" in str(e.code) or "IP" in msg or "permissions" in msg.lower():
                msg = (
                    "API key rejected by Binance Testnet (-2015). This usually means: "
                    "(1) The key has an IP restriction — go to testnet.binance.vision, "
                    "edit the key, and either remove IP restrictions or add your server IP. "
                    "(2) The key was revoked — generate a new one. "
                    "(3) Wrong key — make sure you copied from testnet.binance.vision, not real Binance."
                )
            else:
                msg = "Invalid API key or secret. Generate keys at testnet.binance.vision."
        return {
            "success": False,
            "message": msg,
        }
    except Exception as e:
        err = str(e)
        if "resolve" in err.lower() or "getaddrinfo" in err.lower() or "NameResolution" in err:
            err = "Cannot reach testnet.binance.vision — DNS/network error. Check your internet connection."
        elif "Invalid API" in err or "401" in err:
            err = "Invalid API key. Generate keys at testnet.binance.vision."
        return {
            "success": False,
            "message": f"Connection failed: {err}",
        }

    # Encrypt keys before saving
    encrypted_api    = encrypt_value(api_key)
    encrypted_secret = encrypt_value(secret_key)

    # Save or update in database
    existing = db.query(ExchangeConnection).filter(
        ExchangeConnection.user_id == user_id
    ).first()

    if existing:
        existing.api_key_encrypted    = encrypted_api
        existing.secret_key_encrypted = encrypted_secret
        existing.is_verified          = True
        existing.is_active            = True
        existing.account_type         = account_type
        existing.last_synced          = datetime.utcnow()
        existing.updated_at           = datetime.utcnow()
        db.commit()
    else:
        connection = ExchangeConnection(
            user_id              = user_id,
            exchange             = "binance_testnet",
            api_key_encrypted    = encrypted_api,
            secret_key_encrypted = encrypted_secret,
            is_verified          = True,
            is_active            = True,
            account_type         = account_type,
            last_synced          = datetime.utcnow(),
        )
        db.add(connection)
        db.commit()

    return {
        "success":        True,
        "message":        "Binance Testnet connected successfully",
        "account_type":   account_type,
        "api_key_masked": mask_api_key(api_key),
    }


def get_client_for_user(db: Session, user_id: int) -> Optional[Client]:
    """
    Get Binance client for a user using their stored keys.
    Returns None if no keys found.
    """
    connection = db.query(ExchangeConnection).filter(
        ExchangeConnection.user_id   == user_id,
        ExchangeConnection.is_active == True,
    ).first()

    if not connection:
        return None

    try:
        api_key    = decrypt_value(connection.api_key_encrypted)
        secret_key = decrypt_value(connection.secret_key_encrypted)
        return get_binance_client(api_key, secret_key)
    except Exception as e:
        logger.error(f"Failed to decrypt keys for user {user_id}: {e}")
        return None


def get_connection_status(db: Session, user_id: int) -> dict:
    """
    Get connection status for a user.
    Returns connected status and masked API key.
    """
    connection = db.query(ExchangeConnection).filter(
        ExchangeConnection.user_id == user_id
    ).first()

    if not connection:
        return {
            "connected":   False,
            "exchange":    None,
            "last_synced": None,
        }

    api_key = decrypt_value(connection.api_key_encrypted)

    return {
        "connected":      connection.is_verified and connection.is_active,
        "exchange":       connection.exchange,
        "account_type":   connection.account_type,
        "api_key_masked": mask_api_key(api_key),
        "last_synced":    connection.last_synced.isoformat() if connection.last_synced else None,
    }


def get_account_balances(db: Session, user_id: int) -> dict:
    """
    Fetch real account balances from Binance testnet.
    Returns all non-zero balances.
    """
    client = get_client_for_user(db, user_id)
    if not client:
        return {"error": "No Binance connection found. Please add API keys in Settings."}

    try:
        account  = client.get_account()
        balances = account.get("balances", [])

        # Filter non-zero balances
        non_zero = []
        for b in balances:
            free   = float(b.get("free",   0))
            locked = float(b.get("locked", 0))
            total  = free + locked

            if total > 0:
                asset      = b["asset"]
                usdt_value = 0.0
                if asset == "USDT":
                    usdt_value = total
                elif f"{asset}USDT" in NEXUS_SYMBOLS.values():
                    try:
                        ticker     = client.get_symbol_ticker(symbol=f"{asset}USDT")
                        usdt_value = total * float(ticker["price"])
                    except Exception:
                        usdt_value = 0.0

                non_zero.append({
                    "asset":      asset,
                    "free":       round(free,       8),
                    "locked":     round(locked,     8),
                    "total":      round(total,      8),
                    "usdt_value": round(usdt_value, 2),
                })

        non_zero.sort(key=lambda x: x["usdt_value"], reverse=True)
        total_usdt = sum(b["usdt_value"] for b in non_zero)

        # Update last synced
        connection = db.query(ExchangeConnection).filter(
            ExchangeConnection.user_id == user_id
        ).first()
        if connection:
            connection.last_synced = datetime.utcnow()
            db.commit()

        return {
            "balances":   non_zero,
            "total_usdt": round(total_usdt, 2),
            "synced_at":  datetime.utcnow().isoformat(),
        }

    except BinanceAPIException as e:
        return {"error": f"Binance API error: {e.message}"}
    except Exception as e:
        return {"error": f"Failed to fetch balances: {str(e)}"}


def get_open_orders(db: Session, user_id: int) -> dict:
    """Fetch all open orders from Binance testnet."""
    client = get_client_for_user(db, user_id)
    if not client:
        return {"error": "No Binance connection found"}

    try:
        orders = client.get_open_orders()
        return {
            "orders": [
                {
                    "order_id": o["orderId"],
                    "symbol":   o["symbol"],
                    "side":     o["side"],
                    "type":     o["type"],
                    "quantity": o["origQty"],
                    "price":    o["price"],
                    "status":   o["status"],
                    "time":     datetime.fromtimestamp(o["time"] / 1000).isoformat(),
                }
                for o in orders
            ],
            "count": len(orders),
        }
    except BinanceAPIException as e:
        return {"error": f"Binance API error: {e.message}"}
    except Exception as e:
        return {"error": str(e)}


def get_trade_history(
    db:      Session,
    user_id: int,
    symbol:  str = "BTCUSDT",
    limit:   int = 20,
) -> dict:
    """Fetch recent trade history for a symbol."""
    client = get_client_for_user(db, user_id)
    if not client:
        return {"error": "No Binance connection found"}

    try:
        trades = client.get_my_trades(symbol=symbol, limit=limit)
        return {
            "symbol": symbol,
            "trades": [
                {
                    "trade_id":   t["id"],
                    "symbol":     t["symbol"],
                    "side":       "BUY" if t["isBuyer"] else "SELL",
                    "quantity":   t["qty"],
                    "price":      t["price"],
                    "commission": t["commission"],
                    "time":       datetime.fromtimestamp(t["time"] / 1000).isoformat(),
                }
                for t in trades
            ],
            "count": len(trades),
        }
    except BinanceAPIException as e:
        return {"error": f"Binance API error: {e.message}"}
    except Exception as e:
        return {"error": str(e)}


def get_current_prices(db: Session, user_id: int) -> dict:
    """Get current prices for all NEXUS tracked coins."""
    client = get_client_for_user(db, user_id)
    if not client:
        return {"error": "No Binance connection found"}

    try:
        prices = {}
        for nexus_symbol, binance_symbol in NEXUS_SYMBOLS.items():
            try:
                ticker = client.get_symbol_ticker(symbol=binance_symbol)
                prices[nexus_symbol] = {
                    "symbol":         nexus_symbol,
                    "binance_symbol": binance_symbol,
                    "price":          float(ticker["price"]),
                }
            except Exception:
                pass

        return {"prices": prices, "count": len(prices)}
    except Exception as e:
        return {"error": str(e)}


def place_order(
    db:         Session,
    user_id:    int,
    symbol:     str,
    side:       str,
    order_type: str,
    quantity:   float,
    price:      Optional[float] = None,
    stop_price: Optional[float] = None,
) -> dict:
    """
    Place a real trade order on Binance testnet.

    symbol:     NEXUS symbol e.g. 'BTC'
    side:       'BUY' or 'SELL'
    order_type: 'MARKET' or 'LIMIT'
    quantity:   amount to buy/sell
    price:      required for LIMIT orders
    stop_price: optional stop loss price
    """
    client = get_client_for_user(db, user_id)
    if not client:
        return {"error": "No Binance connection found. Add API keys in Settings."}

    binance_symbol = NEXUS_SYMBOLS.get(symbol.upper())
    if not binance_symbol:
        return {"error": f"Symbol {symbol} not supported. Valid: {', '.join(NEXUS_SYMBOLS.keys())}"}

    side       = side.upper()
    order_type = order_type.upper()

    if side not in ["BUY", "SELL"]:
        return {"error": "Side must be BUY or SELL"}

    if order_type not in ["MARKET", "LIMIT"]:
        return {"error": "Order type must be MARKET or LIMIT"}

    if order_type == "LIMIT" and not price:
        return {"error": "Price is required for LIMIT orders"}

    try:
        if order_type == "MARKET":
            response = client.order_market(
                symbol   = binance_symbol,
                side     = side,
                quantity = quantity,
            )
        else:
            response = client.order_limit(
                symbol      = binance_symbol,
                side        = side,
                quantity    = quantity,
                price       = str(price),
                timeInForce = Client.TIME_IN_FORCE_GTC,
            )

        order = TradeOrder(
            user_id          = user_id,
            exchange         = "binance_testnet",
            binance_order_id = str(response.get("orderId")),
            symbol           = symbol.upper(),
            side             = side,
            order_type       = order_type,
            quantity         = str(quantity),
            price            = str(price) if price else None,
            stop_price       = str(stop_price) if stop_price else None,
            status           = response.get("status", "NEW"),
            filled_quantity  = str(response.get("executedQty", 0)),
            raw_response     = json.dumps(response),
        )
        db.add(order)
        db.commit()
        db.refresh(order)

        return {
            "success":           True,
            "order_id":          order.id,
            "binance_order_id":  response.get("orderId"),
            "symbol":            symbol.upper(),
            "binance_symbol":    binance_symbol,
            "side":              side,
            "type":              order_type,
            "quantity":          quantity,
            "price":             price,
            "status":            response.get("status"),
            "message":           f"{side} order placed successfully on Binance Testnet",
        }

    except BinanceOrderException as e:
        return {"error": f"Order failed: {e.message}"}
    except BinanceAPIException as e:
        return {"error": f"Binance API error: {e.message}"}
    except Exception as e:
        return {"error": f"Order failed: {str(e)}"}


def cancel_order(
    db:       Session,
    user_id:  int,
    order_id: int,
) -> dict:
    """Cancel an open order on Binance testnet."""
    client = get_client_for_user(db, user_id)
    if not client:
        return {"error": "No Binance connection found"}

    order = db.query(TradeOrder).filter(
        TradeOrder.id      == order_id,
        TradeOrder.user_id == user_id,
    ).first()

    if not order:
        return {"error": "Order not found"}

    if not order.binance_order_id:
        return {"error": "No Binance order ID found"}

    binance_symbol = NEXUS_SYMBOLS.get(order.symbol)
    if not binance_symbol:
        return {"error": "Invalid symbol"}

    try:
        client.cancel_order(
            symbol  = binance_symbol,
            orderId = int(order.binance_order_id),
        )

        order.status     = "CANCELED"
        order.updated_at = datetime.utcnow()
        db.commit()

        return {
            "success": True,
            "message": f"Order {order_id} cancelled successfully",
        }
    except BinanceAPIException as e:
        return {"error": f"Cancel failed: {e.message}"}
    except Exception as e:
        return {"error": str(e)}


def get_nexus_orders(db: Session, user_id: int, limit: int = 50) -> dict:
    """Get all orders placed through NEXUS for a user."""
    orders = db.query(TradeOrder).filter(
        TradeOrder.user_id == user_id
    ).order_by(
        TradeOrder.created_at.desc()
    ).limit(limit).all()

    return {
        "orders": [
            {
                "id":               o.id,
                "binance_order_id": o.binance_order_id,
                "symbol":           o.symbol,
                "side":             o.side,
                "order_type":       o.order_type,
                "quantity":         o.quantity,
                "price":            o.price,
                "status":           o.status,
                "filled_quantity":  o.filled_quantity,
                "filled_price":     o.filled_price,
                "created_at":       o.created_at.isoformat(),
            }
            for o in orders
        ],
        "count": len(orders),
    }
