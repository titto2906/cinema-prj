from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from app.db import get_conn
from app.deps import customer_only
from app.schemas import PaymentConfirm
from app.services import booking_service as svc

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post("/confirm")
def confirm(body: PaymentConfirm, user: dict = Depends(customer_only), conn: Connection = Depends(get_conn)):
    return svc.confirm_payment(conn, body.booking_id, user["id"], body.payment_method)
