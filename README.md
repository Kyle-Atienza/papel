# Papel — Exam Builder

A web app for teachers to build exams from structured fields and get a clean,
never-broken layout. Product scope, data model and save format are in
[`CLAUDE.md`](./CLAUDE.md).

## Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · [shadcn/ui](https://ui.shadcn.com)
(Base UI primitives, `base-nova` style) · Zustand

## Commands

```sh
pnpm install
pnpm dev       # http://localhost:5173
pnpm build     # typecheck + production build
pnpm lint
pnpm test      # unit tests: Markdown save format round trips and importer cases
```

Add a shadcn component with `pnpm dlx shadcn@latest add <name>`.

## Saving and opening

**File ▸ Save as .md** writes the exam in the Papel Markdown format (`CLAUDE.md` §6): a readable text file that opens in any editor. **File ▸ Open…** reads one back. If the file has problems, or you have unsaved work, a dialog lists them (with line numbers) before anything is replaced. The `.md` file contains the answer key, so share the PDF or Word copy with students, not this file.

The writer is `src/exam/markdown/serialize.ts` and the reader is `parse.ts`. Each test type describes its own lines in `toMarkdown` / `fromMarkdown`. There is no autosave yet.

## Exports

- **Word (.docx)** is generated in the browser from the exam with the `docx` package (loaded only when you export). Each test type's `toDocx` builds its part; the page setup and header live in `src/export/build-docx.ts`.
- **PDF** uses the browser's print engine on the live preview, so it matches the preview exactly. The print stylesheet is in `PaperPreview` and `index.css`; choose **Save as PDF** in the print window.
- Both follow the **Answer key** switch: off exports the student copy, on exports the teacher's copy.

## Layout

```
src/
  exam/         data model (types.ts), derived values (derive.ts), stores, sample exam, markdown/ (save format)
  tests/        one module per test type: editor, print rendering, Word layout, defaults
  export/       PDF (print) and Word (.docx) export
  components/   app UI (header, test cards, paper preview); ui/ is shadcn
legacy/         the original HTML design mock-up this app was converted from
```

To add a test type, create a module in `src/tests/` that exports a plugin
(see `plugin.ts`) and register it in `registry.ts`.
