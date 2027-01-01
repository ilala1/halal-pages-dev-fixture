# Halal Pages DEV test fixture

A **software test fixture** for [Halal Pages](https://halalpages.org) development. The mosque is **fictional**, the
prayer times are **synthetic** (a rough sun-position formula for an invented place), and nothing here may be used for prayer. No real person, mosque or user data appears.

| Folder | Scenario |
|---|---|
| `monthly/` | Text PDF, January 2027 |
| `template-month-1/`, `template-month-2/` | Same column layout without prayer names, consecutive months |
| `changed-layout/` | Same headings, columns in a different order |
| `annual/` | Twelve pages, January to December 2027 |
| `scanned/` | Image-only PDF with no text layer |
| `html-dated/` | Web table headed January 2027 |
| `html-undated/` | Web table that does not state its month |
| `html-stale/` | Web table for a past month (December 2026) |
| `html-updating/` | Web table for January 2027, revised by copying a variant over it |
| `variants/` | Revised January PDF (copy over `monthly/`) and revised web table (copy over `html-updating/index.html`) |

Pages carry `noindex`. PDFs on GitHub Pages cannot be given a `noindex` header.

Regenerate with `npm install && node generate.cjs`.
