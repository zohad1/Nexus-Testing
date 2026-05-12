"""
NEXUS Exchange Routes
Binance Testnet integration endpoints.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, validator
from typing import Optional
import json
from database import get_db
from dependencies import get_current_user
from models.user import User
from services import binance_service
from services.audit_service import log_action
import logging

logger = logging.getLogger("nexus.exchange")

router = APIRouter()


# ── Pydantic Schemas ──────────────────────────────────────────────────────────

class ConnectExchangeRequest(BaseModel):
    api_key:    str
    secret_key: str

    @validator("api_key")
    def api_key_not_empty(cls, v):
        if not v or not v.strip():
            raise ValueError("API key cannot be empty")
        return v.strip()

    @validator("secret_key")
    def secret_key_not_empty(cls, v):
        if not v or not v.strip():
            raise ValueError("Secret key cannot be empty")
        return v.strip()


class PlaceOrderRequest(BaseModel):
    symbol:     str
    side:       str
    order_type: str
    quantity:   float
    price:      Optional[float] = None
    stop_price: Optional[float] = None

    @validator("symbol")
    def symbol_upper(cls, v):
        return v.upper().strip()

    @validator("side")
    def side_valid(cls, v):
        v = v.upper()
        if v not in ["BUY", "SELL"]:
            raise ValueError("Side must be BUY or SELL")
        return v

    @validator("order_type")
    def order_type_valid(cls, v):
        v = v.upper()
        if v not in ["MARKET", "LIMIT"]:
            raise ValueError("Order type must be MARKET or LIMIT")
        return v

    @validator("quantity")
    def quantity_positive(cls, v):
        if v <= 0:
            raise ValueError("Quantity must be positive")
        return v


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/connect")
def connect_exchange(
    body:         ConnectExchangeRequest,
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Connect Binance Testnet with API keys."""
    result = binance_service.save_api_keys(
        db         = db,
        user_id    = current_user.id,
        api_key    = body.api_key,
        secret_key = body.secret_key,
    )

    if result.get("success"):
        log_action(
            db        = db,
            user_id   = current_user.id,
            action    = "EXCHANGE_CONNECTED",
            details   = json.dumps({"exchange": "binance_testnet", "account_type": result.get("account_type")}),
        )

    return result


@router.get("/status")
def get_exchange_status(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get current exchange connection status."""
    return binance_service.get_connection_status(db, current_user.id)


@router.delete("/disconnect")
def disconnect_exchange(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Disconnect and remove exchange API keys."""
    from models.exchange import ExchangeConnection

    connection = db.query(ExchangeConnection).filter(
        ExchangeConnection.user_id == current_user.id
    ).first()

    if not connection:
        return {"success": True, "message": "Already disconnected"}

    db.delete(connection)
    db.commit()

    log_action(
        db      = db,
        user_id = current_user.id,
        action  = "EXCHANGE_DISCONNECTED",
        details = json.dumps({"exchange": "binance_testnet"}),
    )

    return {"success": True, "message": "Exchange disconnected successfully"}


@router.get("/balances")
def get_balances(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get account balances from Binance Testnet."""
    return binance_service.get_account_balances(db, current_user.id)


@router.get("/prices")
def get_prices(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get current prices for all NEXUS tracked coins."""
    return binance_service.get_current_prices(db, current_user.id)


@router.get("/open-orders")
def get_open_orders(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get all open orders from Binance Testnet."""
    return binance_service.get_open_orders(db, current_user.id)


@router.get("/trades/{symbol}")
def get_trade_history(
    symbol:       str,
    limit:        int     = 20,
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get trade history for a specific symbol."""
    from services.binance_service import NEXUS_SYMBOLS
    binance_symbol = NEXUS_SYMBOLS.get(symbol.upper())
    if not binance_symbol:
        raise HTTPException(
            status_code = 400,
            detail      = f"Symbol {symbol} not supported. Valid: {', '.join(NEXUS_SYMBOLS.keys())}",
        )
    return binance_service.get_trade_history(db, current_user.id, binance_symbol, limit)


@router.get("/orders")
def get_orders(
    limit:        int     = 50,
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get all orders placed through NEXUS."""
    return binance_service.get_nexus_orders(db, current_user.id, limit)


@router.post("/orders")
def place_order(
    body:         PlaceOrderRequest,
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Place a trade order on Binance Testnet."""
    result = binance_service.place_order(
        db         = db,
        user_id    = current_user.id,
        symbol     = body.symbol,
        side       = body.side,
        order_type = body.order_type,
        quantity   = body.quantity,
        price      = body.price,
        stop_price = body.stop_price,
    )

    if result.get("success"):
        log_action(
            db      = db,
            user_id = current_user.id,
            action  = "TRADE_PLACED",
            details = json.dumps({
                "symbol":     body.symbol,
                "side":       body.side,
                "order_type": body.order_type,
                "quantity":   body.quantity,
                "price":      body.price,
            }),
        )
        try:
            from services.notification_service import create_trade_notification
            create_trade_notification(
                db         = db,
                user_id    = current_user.id,
                symbol     = body.symbol,
                side       = body.side,
                order_type = body.order_type,
                quantity   = body.quantity,
                price      = body.price,
                order_id   = result.get("order_id", 0),
                status     = result.get("status", "NEW"),
            )
        except Exception as _e:
            logger.warning(f"Trade notification failed: {_e}")

    return result


@router.delete("/orders/{order_id}")
def cancel_order(
    order_id:     int,
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Cancel an open order."""
    result = binance_service.cancel_order(db, current_user.id, order_id)

    if result.get("success"):
        log_action(
            db      = db,
            user_id = current_user.id,
            action  = "ORDER_CANCELLED",
            details = json.dumps({"order_id": order_id}),
        )

    return result
