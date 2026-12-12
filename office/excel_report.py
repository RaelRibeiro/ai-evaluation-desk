from __future__ import annotations

from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.table import Table, TableStyleInfo

from office.reviews import EVIDENCE, FIELDS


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
