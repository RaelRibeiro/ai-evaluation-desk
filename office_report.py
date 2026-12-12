from __future__ import annotations

import argparse
import csv
from pathlib import Path
from statistics import mean

from docx import Document
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.table import Table, TableStyleInfo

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


def write_excel(reviews: list[dict], destination: Path) -> None:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Reviews"
    sheet.append(("Artifact", "Accuracy", "Completeness", "Usability", "Feedback", "Decision", "Source", "Expected", "Observed"))
    sheet.freeze_panes = "B2"
    for review in reviews:
        sheet.append([review[key] for key in (*FIELDS, "decision", *EVIDENCE)])
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                cell.data_type = "s"
                cell.alignment = Alignment(vertical="center", wrap_text=True)
    for col, width in zip("ABCDEFGHI", (33, 13, 17, 13, 60, 15, 35, 38, 38), strict=True):
        sheet.column_dimensions[col].width = width
    if reviews:
        table = Table(displayName="ArtifactReviews", ref=f"A1:I{sheet.max_row}")
        table.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
        sheet.add_table(table)
    for cell in sheet[1]:
        cell.font = Font(color="FFFFFF", bold=True)
        cell.fill = PatternFill("solid", fgColor="155B70")
    workbook.save(destination)


def write_word(reviews: list[dict], destination: Path) -> None:
    document = Document()
    document.add_heading("Artifact evaluation report", level=0)
    document.add_paragraph(f"{len(reviews)} records reviewed.")
    if reviews:
        for skill in SCORES:
            document.add_paragraph(f"{skill.capitalize()} averaged {mean(r[skill] for r in reviews):.2f} out of 5.")
    needs_revision = [review for review in reviews if review["decision"] == "Revise"]
    document.add_heading("Items for revision", level=1)
    document.add_paragraph(f"{len(needs_revision)} records met the revision rule.")
    for review in needs_revision:
        document.add_heading(review["artifact"], level=2)
        document.add_paragraph(review["feedback"])
        for field in EVIDENCE:
            if review[field]:
                document.add_paragraph(f"{field.capitalize()} — {review[field]}")
    document.save(destination)


def main() -> None:
    parser = argparse.ArgumentParser(description="Convert a Review Desk export to Excel and Word.")
    parser.add_argument("input", type=Path)
    parser.add_argument("--out", type=Path, default=Path("reports"))
    args = parser.parse_args()
    reviews = load_reviews(args.input)
    args.out.mkdir(parents=True, exist_ok=True)
    write_excel(reviews, args.out / "review-report.xlsx")
    write_word(reviews, args.out / "review-summary.docx")


if __name__ == "__main__":
    main()
