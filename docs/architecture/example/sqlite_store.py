from domain import Order, OrderId, Status


class SQLite:
    def __init__(self, db):
        self.db = db
        db.execute("CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, qty INTEGER, status TEXT)")

    def get(self, key: OrderId) -> Order:
        row = self.db.execute("SELECT qty,status FROM orders WHERE id=?", (key.value,)).fetchone()
        if row is None:
            raise KeyError(key)
        return Order(key, row[0], Status(row[1]))

    def save(self, order: Order) -> None:
        with self.db:
            self.db.execute("INSERT OR REPLACE INTO orders VALUES (?,?,?)",
                            (order.order_id.value, order.quantity, order.status.value))
