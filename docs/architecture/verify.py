"""Run with python verify.py. No external services required."""
import ast
import copy
import json
import sqlite3
import sys
import unittest
from pathlib import Path
import yaml
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent
EX = ROOT / "example"
sys.path.insert(0, str(EX))
from domain import Order, OrderId, OrderSubmitted, Status
from application import Submit
from cli import run
from memory import Memory
from sqlite_store import SQLite


class UniqueLoader(yaml.SafeLoader):
    def construct_mapping(self, node, deep=False):
        result = super().construct_mapping(node, deep)
        if len(result) != len(node.value):
            raise ValueError("duplicate YAML key")
        return result


schema = json.loads((ROOT / 'architecture.schema.json').read_text())
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema)
config = yaml.load((ROOT / 'architecture.yaml').read_text(), Loader=UniqueLoader)
key = OrderId("A1")


def imports(source):
    result = set()
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            result.update(alias.name for alias in node.names)
        if isinstance(node, ast.ImportFrom):
            result.add("." * node.level + (node.module or ""))
    return result


class Checks(unittest.TestCase):
    def test_config(self):
        validator.validate(config)

    def test_duplicate_key(self):
        with self.assertRaises(ValueError):
            yaml.load("a: 1\na: 2", Loader=UniqueLoader)

    def test_schema_guards(self):
        for field, items in [
            ("domain", ["Aggregate"]), ("domain", ["AggregateRoot", "Entity"]),
            ("domain", ["AggregateRoot", "Aggregate"]),
            ("domain", ["EventSourcedAggregate", "Aggregate", "AggregateRoot", "Entity"]),
            ("domain", ["Entity", "Entity"]), ("domain", ["Unknown"]),
            ("outbound_ports", []), ("wrong_field", [])]:
            with self.subTest(field=field, items=items):
                data = copy.deepcopy(config)
                data["architecture"].update(domain=[], driven_adapters=["RepositoryImplementation"],
                                            outbound_ports=["Repository"])
                data["architecture"][field] = items
                self.assertFalse(validator.is_valid(data))
        for domain in [["RepositoryInterface"], ["EventSourcedAggregate"]]:
            data = copy.deepcopy(config)
            data["architecture"].update(domain=domain, driven_adapters=["EventStore"], outbound_ports=[])
            self.assertFalse(validator.is_valid(data))

    def test_imports(self):
        allowed = {"domain": {"dataclasses", "enum"}, "ports": {"typing", "domain"},
                   "application": {"ports", "domain"}, "cli": {"ports"},
                   "memory": {"domain"}, "sqlite_store": {"domain", "sqlite3"}}
        for name, modules in allowed.items():
            self.assertFalse(imports((EX / (name + ".py")).read_text()) - modules, name)
        self.assertTrue(imports("import sqlite3") - allowed["domain"])

    def test_invalid_values(self):
        for value in [-1, True, 1.5]:
            with self.assertRaises(ValueError):
                Order(key, value)
        with self.assertRaises(ValueError):
            OrderId(" ")

    def test_isolation_and_immutability(self):
        before = Order(key, 1)
        self.assertEqual(before.submit().status, Status.SUBMITTED)
        self.assertEqual(before.status, Status.DRAFT)

    def contract(self, store):
        use = Submit(store)
        with self.assertRaises(KeyError):
            use.submit(key)
        store.save(Order(key, 0))
        with self.assertRaisesRegex(ValueError, "empty"):
            use.submit(key)
        self.assertEqual(store.get(key), Order(key, 0))
        store.save(Order(key, 2))
        self.assertEqual(use.submit(key), OrderSubmitted(key, 2))
        with self.assertRaisesRegex(ValueError, "already"):
            use.submit(key)
        self.assertEqual(store.get(key), Order(key, 2, Status.SUBMITTED))

    def test_memory_contract(self):
        self.contract(Memory())

    def test_sqlite_contract(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        self.contract(SQLite(db))

    def test_cli(self):
        store = Memory()
        store.save(Order(key, 2))
        self.assertEqual(run(Submit(store), "A1"), "Submitted A1 x 2")

    def test_failed_write(self):
        class Broken(Memory):
            def save(self, order):
                raise OSError("write failed")
        store = Broken()
        store.data[key] = Order(key, 1)
        with self.assertRaises(OSError):
            Submit(store).submit(key)
        self.assertEqual(store.get(key).status, Status.DRAFT)

    def test_documentation(self):
        self.assertEqual((ROOT / "ARCHITECTURE.md").read_text().count("```mermaid"), 8)
        self.assertEqual((ROOT / "Atlas.html").read_text().count("<svg "), 8)
        self.assertEqual(sum(line.startswith("| D-") and line[6:9] == " | " for line in
                             (ROOT / "TRACEABILITY.md").read_text().splitlines()), 45)


if __name__ == "__main__":
    unittest.main(verbosity=2)
