import sqlite3
import sys
from contextlib import closing
from application import Submit
from cli import run
from domain import OrderId, Order
from memory import Memory
from sqlite_store import SQLite


def demo(store):
    store.save(Order(OrderId("A1"), 2))
    print(run(Submit(store), "A1"))


if __name__ == "__main__":
    if sys.argv[1:] == ["sqlite"]:
        with closing(sqlite3.connect(":memory:")) as db:
            demo(SQLite(db))
    elif sys.argv[1:] == ["memory"]:
        demo(Memory())
    else:
        raise SystemExit("choose memory or sqlite")
