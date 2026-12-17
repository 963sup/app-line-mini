from typing import Protocol
from domain import Order, OrderId, OrderSubmitted


class Orders(Protocol):
    def get(self, key: OrderId) -> Order: ...
    def save(self, order: Order) -> None: ...


class SubmitOrder(Protocol):
    def submit(self, key: OrderId) -> OrderSubmitted: ...
