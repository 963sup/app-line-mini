from dataclasses import dataclass, replace
from enum import Enum


class Status(str, Enum):
    DRAFT = "Draft"
    SUBMITTED = "Submitted"


@dataclass(frozen=True)
class OrderId:
    value: str

    def __post_init__(self):
        if not isinstance(self.value, str) or not self.value.strip():
            raise ValueError("empty id")


@dataclass(frozen=True)
class Order:
    order_id: OrderId
    quantity: int
    status: Status = Status.DRAFT

    def __post_init__(self):
        if not isinstance(self.order_id, OrderId) or not isinstance(self.status, Status):
            raise ValueError("invalid order")
        if type(self.quantity) is not int or self.quantity < 0:
            raise ValueError("invalid quantity")
        if self.status == Status.SUBMITTED and not self.quantity:
            raise ValueError("empty order")

    def submit(self):
        if self.status != Status.DRAFT:
            raise ValueError("already submitted")
        return replace(self, status=Status.SUBMITTED)


@dataclass(frozen=True)
class OrderSubmitted:
    order_id: OrderId
    quantity: int
