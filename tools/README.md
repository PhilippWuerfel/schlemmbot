# `tools/` — non-runtime developer tooling

Code in this directory is **development / ETL tooling only**. It is **never** part
of the application runtime, the production build, or any CI-required path. The app
under `src/` is pure bun/TypeScript and does not import anything here.

Tools may use other languages (e.g. Python for data preparation) when that is the
right fit. They produce **committed artifacts** (e.g. seed JSON) that the app reads;
the app never runs the tool itself.

| Tool | Language | What it does |
| --- | --- | --- |
| [`ingredients-ingest/`](./ingredients-ingest/) | Python (run via `uv`) | BLS 4.0 xlsx + custom entries → committed bilingual ingredient seed JSON |
