import argparse
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.table import Table, TableStyleInfo
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Inches, Pt

from evaluate import ROOT, format_values, load_inventory, reference_cases


def write_source(rows, output):
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Inventory"
    sheet.append(("Warehouse", "SKU", "Expected", "Counted"))
    for (warehouse, sku), (_, expected, counted) in rows.items():
        sheet.append((warehouse, sku, expected, counted))
    sheet.freeze_panes = "C2"
    for letter, width in zip("ABCD", (20, 21, 17, 17), strict=True):
        sheet.column_dimensions[letter].width = width
    for cell in sheet[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="123C40")
        cell.alignment = Alignment(vertical="center")
    table = Table(displayName="InventorySource", ref=f"A1:D{sheet.max_row}")
    table.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
    sheet.add_table(table)
    workbook.save(output)


def add_slide(deck, title, lines):
    slide = deck.slides.add_slide(deck.slide_layouts[6])
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = RGBColor.from_string("EFF5F2")
    box = slide.shapes.add_textbox(Inches(0.75), Inches(0.7), Inches(11.8), Inches(5.7))
    frame = box.text_frame
    frame.word_wrap = True
    frame.paragraphs[0].text = title
    frame.paragraphs[0].font.size = Pt(37)
    frame.paragraphs[0].font.bold = True
    frame.paragraphs[0].font.color.rgb = RGBColor.from_string("123C40")
    for line in lines:
        para = frame.add_paragraph()
        para.text = line
        para.space_before = Pt(20)
        para.font.size = Pt(23)
        para.font.color.rgb = RGBColor.from_string("203437")


def write_briefing(cases, output):
    deck = Presentation()
    deck.slide_width = Inches(13.333)
    deck.slide_height = Inches(7.5)
    add_slide(deck, "Can an AI summary be audited?", [
        "Inventory variance evaluation with synthetic ERP data.",
        "We verify arithmetic, completeness, and source citations.",
        "The submitted drafts were intentionally constructed for testing.",
    ])
    for case, (source, expected, correction) in cases.items():
        lines = [f"Evidence: {source}", format_values(expected), correction]
        add_slide(deck, case.replace("-", " ").title(), lines)
    add_slide(deck, "From finding to feedback", [
        "Attach the cited range, expected result, observed result, and correction.",
        "Record scores in the review API and export the findings to Excel and Word.",
        "Use the same prompt and fixtures for a separate Claude run.",
    ])
    deck.save(output)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    rows = load_inventory(ROOT / "inventory.csv")
    write_source(rows, args.out / "inventory.xlsx")
    write_briefing(reference_cases(rows), args.out / "inventory-briefing.pptx")


if __name__ == "__main__":
    main()
