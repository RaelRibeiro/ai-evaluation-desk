# Reproduce the evaluation in Claude

Use the synthetic [source workbook](artifacts/inventory.xlsx) or import [inventory.csv](inventory.csv) into a Google Sheet named `Inventory`. Keep the source tab and its order. Use a separate copy for each run.

1. In Claude Cowork, provide the workbook as input. Ask for a checked Excel working copy and a short Word memo. A PowerPoint briefing can be produced from the approved findings.
2. In Google Workspace, convert the workbook to a native Google Sheet. Use Claude in Sheets to run the same analysis. Transfer the confirmed findings to a Google Doc and, optionally, Google Slides.
3. Save the answer as a separate JSON input. In its `origin` field, record the tool, actual date and model label displayed. Retain the original output and assess the citation and explanation alongside the automated results.

## Prompt

> Review the four rows in the Inventory sheet. Compute signed inventory variance as counted minus expected. Report percentages to two decimals on the expected baseline. Use null when the baseline is zero. Provide the exact sheet range for each finding. Keep all warehouses in the overall result.
>
> Return one JSON object with an `origin` field and a `claims` object. Include these IDs and metric keys:
>
> - `filter-variance` for North / FILTER-01, with `variance_units` and `variance_percent`.
> - `zero-baseline` for North / VALVE-02, with `variance_units` and `variance_percent`.
> - `all-warehouses`, with `expected_units`, `counted_units`, `variance_units` and `variance_percent`.
>
> Each claim must have a `source` string such as `Inventory!A2:D2` and a `values` object. Use numbers or null. Then create a short memo explaining the evidence and any assumptions a reviewer should check.

Pass the saved JSON to `evaluate.py --submission` for comparison. The committed sample is an intentionally flawed fixture. It contains no output from a live Claude, Office or Google Workspace session.
