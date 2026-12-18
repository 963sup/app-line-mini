from domain import OrderId, OrderSubmitted
from ports import Orders


class Submit:
    def __init__(self, orders: Orders):
        self.orders = orders

    def submit(self, key: OrderId) -> OrderSubmitted:
        result = self.orders.get(key).submit()
        self.orders.save(result)
        return OrderSubmitted(result.order_id, result.quantity)
