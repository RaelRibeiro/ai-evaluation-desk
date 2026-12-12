# Inventory Variance Evaluation

An AI quality case study built around a small synthetic ERP export. It demonstrates how to validate spreadsheet results with an independent calculation, capture traceable evidence, and give feedback another person can reproduce.

| Case | Verified result | Test draft |
|---|---|---|
| One product and warehouse | -24 units, -20.00% | Divides by counted units and reports -25%. |
| Zero expected inventory | +10 units, percentage N/A | Invents a 100% percentage and omits the source range. |
| Combined result | 300 expected, 286 counted, -14 units and -4.67% | Drops the row with zero expected inventory and reports 276 counted. |

The [source workbook](artifacts/inventory.xlsx) contains fictitious inputs. The [Excel review](artifacts/review-report.xlsx), [Word memo](artifacts/review-summary.docx) and [PowerPoint briefing](artifacts/inventory-briefing.pptx) document the results. The three draft answers were created as test fixtures.

## Rubric

- Accuracy is 5 when every supplied value agrees with the reference, 3 when values are only missing, and 2 when a supplied value is wrong or the draft adds an unsupported metric.
- Completeness is 5 when all requested metrics are present and 2 when one is missing.
- Usability is 5 when the exact source range is supplied and 2 when it is missing or incorrect.
- The Review Desk flags a case for revision when any score is 2 or lower. The rubric checks structured fields. A human reviewer reads the memo and verifies the reasoning and usability of the suggested correction.

## Reproduce

From the repository root:

```sh
npm ci
npm run build
python -m pip install -r requirements-office.txt
python -m unittest discover -s case-studies/inventory -p 'test_*.py'
python case-studies/inventory/evaluate.py --out reports/inventory-reviews.json
node case-studies/inventory/record-reviews.mjs reports/inventory-reviews.json reports/inventory-reviews.csv
python office_report.py reports/inventory-reviews.csv --out reports
python case-studies/inventory/build_artifacts.py --out reports
```

[Claude and Workspace runbook](CLAUDE.md) provides the prompt, input format and verification steps for a live run.
