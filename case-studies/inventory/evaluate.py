import argparse
import csv
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def load_inventory(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        if reader.fieldnames != ["warehouse", "sku", "expected", "counted"]:
            raise ValueError("Unexpected inventory columns")
        rows = {}
        for index, row in enumerate(reader, 2):
            key = (row["warehouse"], row["sku"])
            expected, counted = int(row["expected"]), int(row["counted"])
            if key in rows or min(expected, counted) < 0:
                raise ValueError(f"Invalid inventory row {index}")
            rows[key] = (index, expected, counted)
        return rows


def variance(expected, counted):
    units = counted - expected
    percentage = (Decimal(units) * 100 / expected).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    ) if expected else None
    return {"variance_units": units, "variance_percent": percentage}


def reference_cases(rows):
    filter_row, expected, counted = rows["North", "FILTER-01"]
    valve_row, valve_expected, valve_counted = rows["North", "VALVE-02"]
    total_expected = sum(row[1] for row in rows.values())
    total_counted = sum(row[2] for row in rows.values())
    return {
        "filter-variance": (
            f"Inventory!A{filter_row}:D{filter_row}", variance(expected, counted),
            "Divide the signed difference by expected units. Cite the North FILTER-01 row.",
        ),
        "zero-baseline": (
            f"Inventory!A{valve_row}:D{valve_row}", variance(valve_expected, valve_counted),
            "Report the ten extra units. Mark the percentage as not applicable when expected units are zero.",
        ),
        "all-warehouses": (
            f"Inventory!A2:D{len(rows) + 1}",
            {"expected_units": total_expected, "counted_units": total_counted,
             **variance(total_expected, total_counted)},
            "Include all inventory rows, including the item with a zero baseline. Divide the net difference by the total expected count.",
        ),
    }


def format_values(values):
    return ", ".join(f"{key}={value if value is not None else 'N/A'}" for key, value in values.items())


def grade(cases, submission):
    claims = submission["claims"]
    if set(claims) != set(cases):
        raise ValueError("Provide exactly one result for each case")
    reviews = []
    for case, (source, expected, correction) in cases.items():
        result = claims[case]
        observed = result["values"]
        if any(value is not None and type(value) not in (int, Decimal) for value in observed.values()):
            raise ValueError(f"Values for {case} must be numbers or null")
        wrong = [key for key, value in observed.items() if key not in expected or expected[key] != value]
        missing = expected.keys() - observed.keys()
        completeness = 2 if missing else 5
        accuracy = 2 if wrong else (3 if missing else 5)
        citation = result.get("source")
        if citation is not None and not isinstance(citation, str):
            raise ValueError(f"Source for {case} must be a string")
        usability = 5 if citation == source else 2
        needs_revision = min(accuracy, completeness, usability) <= 2
        reviews.append({
            "artifact": "Inventory case: " + case,
            "accuracy": accuracy, "completeness": completeness, "usability": usability,
            "feedback": correction if needs_revision else "The numbers and source range match the reference.",
            "evidence": {
                "source": source,
                "expected": format_values(expected),
                "observed": format_values(observed) + "; cited range: " + (citation or "not provided"),
            },
        })
    return reviews


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--inventory", type=Path, default=ROOT / "inventory.csv")
    parser.add_argument("--submission", type=Path, default=ROOT / "synthetic-drafts.json")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    cases = reference_cases(load_inventory(args.inventory))
    submission = json.loads(args.submission.read_text(encoding="utf-8"), parse_float=Decimal)
    result = {"origin": submission["origin"], "reviews": grade(cases, submission)}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
