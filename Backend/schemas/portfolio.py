from pydantic import BaseModel, field_validator
from typing import Optional


class AddHoldingRequest(BaseModel):
    """Request body to add a new holding."""
    symbol:      str
    quantity:    float
    entry_price: float

    @field_validator("symbol")
    @classmethod
    def validate_symbol(cls, v):
        valid = ["BTC","ETH","BNB","SOL","ADA","XRP","DOGE","MATIC","AVAX","LINK"]
        v = v.upper().strip()
        if v not in valid:
            raise ValueError(f"Invalid symbol. Must be one of: {', '.join(valid)}")
        return v

    @field_validator("quantity")
    @classmethod
    def validate_quantity(cls, v):
        if v <= 0:
            raise ValueError("Quantity must be greater than zero")
        return round(v, 8)

    @field_validator("entry_price")
    @classmethod
    def validate_price(cls, v):
        if v <= 0:
            raise ValueError("Entry price must be greater than zero")
        return round(v, 6)


class UpdateHoldingRequest(BaseModel):
    """Request body to update a holding."""
    quantity:    Optional[float] = None
    entry_price: Optional[float] = None

    @field_validator("quantity")
    @classmethod
    def validate_quantity(cls, v):
        if v is not None and v <= 0:
            raise ValueError("Quantity must be greater than zero")
        return round(v, 8) if v is not None else v

    @field_validator("entry_price")
    @classmethod
    def validate_price(cls, v):
        if v is not None and v <= 0:
            raise ValueError("Entry price must be greater than zero")
        return round(v, 6) if v is not None else v


class HoldingResponse(BaseModel):
    """Single holding in portfolio response."""
    id:            int
    symbol:        str
    name:          str
    quantity:      float
    entry_price:   float
    current_price: float
    current_value: float
    invested:      float
    pnl:           float
    pnl_pct:       float
    weight_pct:    float

    class Config:
        from_attributes = True


class PortfolioResponse(BaseModel):
    """Full portfolio response."""
    portfolio_id:   int
    name:           str
    total_value:    float
    total_invested: float
    total_pnl:      float
    total_pnl_pct:  float
    holdings:       list


class OptimizationResponse(BaseModel):
    """Portfolio optimization result."""
    expected_annual_return: float
    annual_volatility:      float
    sharpe_ratio:           float
    weights:                dict
    current_weights:        Optional[dict] = None
    message:                str
