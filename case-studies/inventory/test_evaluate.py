import json
import unittest
from decimal import Decimal

from evaluate import ROOT, grade, load_inventory, reference_cases, variance


class InventoryEvaluationTests(unittest.TestCase):
    def setUp(self):
        self.cases = reference_cases(load_inventory(ROOT / "inventory.csv"))

    def test_reference_calculations(self):
        self.assertEqual(variance(120, 96), {"variance_units": -24, "variance_percent": Decimal("-20.00")})
        self.assertEqual(variance(0, 10), {"variance_units": 10, "variance_percent": None})
        self.assertEqual(self.cases["all-warehouses"][1], {
            "expected_units": 300, "counted_units": 286,
            "variance_units": -14, "variance_percent": Decimal("-4.67"),
        })

    def test_synthetic_errors_are_detected(self):
        sample = json.loads((ROOT / "synthetic-drafts.json").read_text(), parse_float=Decimal)
        reviews = grade(self.cases, sample)
        self.assertEqual([row["accuracy"] for row in reviews], [2, 2, 2])
        self.assertEqual([row["usability"] for row in reviews], [5, 2, 5])
        self.assertTrue(all(row["feedback"] for row in reviews))

    def test_reference_submissions_have_no_false_flags(self):
        claims = {case: {"source": source, "values": expected} for case, (source, expected, _) in self.cases.items()}
        reviews = grade(self.cases, {"claims": claims})
        self.assertTrue(all(min(row["accuracy"], row["completeness"], row["usability"]) == 5 for row in reviews))

    def test_missing_value_requires_revision(self):
        claims = {case: {"source": source, "values": dict(expected)} for case, (source, expected, _) in self.cases.items()}
        del claims["filter-variance"]["values"]["variance_percent"]
        self.assertEqual(grade(self.cases, {"claims": claims})[0]["completeness"], 2)

    def test_unsupported_claim_requires_revision(self):
        claims = {case: {"source": source, "values": dict(expected)} for case, (source, expected, _) in self.cases.items()}
        claims["filter-variance"]["values"]["projected_loss"] = 50
        self.assertEqual(grade(self.cases, {"claims": claims})[0]["accuracy"], 2)
