from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from services import price_service

router = APIRouter()


@router.get("/latest")
def get_latest_prices(db: Session = Depends(get_db)):
    return price_service.get_latest_prices(db)


@router.get("/history/{coin}")
def get_price_history(coin: str, days: int = 30, db: Session = Depends(get_db)):
    return price_service.get_price_history(db, coin, days)
