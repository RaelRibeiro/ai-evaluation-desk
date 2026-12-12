from __future__ import annotations

import argparse
from pathlib import Path

from office.excel_report import write_excel
from office.reviews import load_reviews
from office.word_report import write_word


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
