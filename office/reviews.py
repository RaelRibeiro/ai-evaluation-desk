from __future__ import annotations

import csv
from pathlib import Path

FIELDS = ("artifact", "accuracy", "completeness", "usability", "feedback")
SCORES = FIELDS[1:4]
EVIDENCE = ("source", "expected", "observed")


def load_reviews(path: Path) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        if not set(FIELDS).issubset(reader.fieldnames or []):
            raise ValueError("Use a CSV export from Review Desk.")
        reviews = []
        for row in reader:
            review = {field: row[field] for field in FIELDS}
            if any(value is None for value in review.values()):
                raise ValueError(f"Incomplete record at line {reader.line_num}.")
            for field in SCORES:
                score = int(review[field])
                if not 1 <= score <= 5:
                    raise ValueError(f"Score outside 1–5 at line {reader.line_num}.")
                review[field] = score
            review["decision"] = "Revise" if min(review[k] for k in SCORES) <= 2 else "Reviewed"
            review.update({field: row.get(field) or "" for field in EVIDENCE})
            reviews.append(review)
    return reviews
