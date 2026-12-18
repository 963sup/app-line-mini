from domain import Order, OrderId


class Memory:
    def __init__(self):
        self.data = {}

    def get(self, key: OrderId) -> Order:
        return self.data[key]

    def save(self, order: Order) -> None:
        self.data[order.order_id] = order
