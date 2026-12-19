# AI Evaluation Desk

A review workflow for cases where a score needs evidence. Reviewers rate an artifact, capture its source and the expected and observed result, then export findings for discussion or correction.

TypeScript · Fastify · SQLite · Python · Excel · Word

[Inventory Variance Evaluation](case-studies/inventory) shows three reproducible AI evaluation scenarios, a tested Python reference, and evidence exported to Excel, Word and PowerPoint.

![AI Evaluation Desk demo showing review scores and the generated CSV](docs/preview.webp)

## Compare two models on the same tasks

```mermaid
flowchart LR
 A[Human labels and costs] --> B[Validate paired tasks] --> C[Accuracy and cost per correct answer]
```

POST /comparisons accepts a JSON body such as:

```json
{"samples":[{"model":"A","task":"case-1","correct":true,"costMicros":100},{"model":"B","task":"case-1","correct":false,"costMicros":75}]}
```

Duplicate pairs or different task sets return 400. Zero correct responses yield null cost per correct answer. The caller supplies measured costs in millionths of a single currency. Labels come from the evaluator. The endpoint processes at most 5,000 samples per comparison. The [local benchmark](benchmarks/local.json) covers the empty summary route, independently of model quality. Reproduce with `python benchmarks/http_load.py --port 3100`.

## Run the demo

```sh
npm ci
npm test
npm run sample
python -m pip install -r requirements-office.txt
python office_report.py review-sample.csv --out reports
```

The fixture is a synthetic spreadsheet summary. The expected total is **1000** and the draft reports **600**. The API records the source range and the diagnosis. The Python script produces a [filterable Excel workbook](examples/review-report.xlsx) and a [Word review memo](examples/review-summary.docx). Both files use synthetic data.

For live requests after the build, run `npm start` and use `http://127.0.0.1:3100`. Node.js 22.13 or later is required.

| Route | Result |
|---|---|
| `POST /reviews` | Saves feedback and integer scores from 1 to 5, with optional source, expected result, and observed result. |
| `GET /reviews/:id` | Retrieves a recorded review and its evidence. |
| `GET /summary` | Returns totals and per-criterion averages. |
| `GET /reviews.csv` | Exports reviews with their decision and evidence. |

## Review decisions

- Fastify validates the request before writing. The review and its evidence are committed together. Older records without evidence remain readable.
- A score of 2 or below flags the review for revision. The CSV export guards text fields against spreadsheet formula interpretation, and the workbook stores user text as text.
- The [tests](test/app.test.ts) cover invalid input, file-backed persistence, CSV escaping, and whether the cited source and discrepancy survive retrieval and export.
- Scores come from a reviewer. The service stores and reports judgments without inferring them from a model.

For an Office exercise, verify the source range and the total in Excel, then open the Word memo and confirm that someone else can reproduce the finding from the evidence.
