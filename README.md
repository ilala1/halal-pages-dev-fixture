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
| `variants/` | Revised January PDF, to copy over `monthly/` for a same-URL revision |

Pages carry `noindex`. PDFs on GitHub Pages cannot be given a `noindex` header.

Regenerate with `npm install && node generate.cjs`.
