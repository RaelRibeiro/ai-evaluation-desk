from __future__ import annotations

from pathlib import Path
from statistics import mean

from docx import Document

from office.reviews import EVIDENCE, SCORES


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
