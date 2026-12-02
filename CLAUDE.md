# Papel — Exam Builder for Teachers

Project instructions for the React build. Read this before you write code. It covers the product, the scope ranked by priority, the data model, the save-file format and the main technical decisions.

> "Papel" is a working name.

---

## 1. Problem

Teachers in the Philippines build exams by hand in Microsoft Word. When an exam gets long and mixes several test types, the layout breaks: numbering drifts, tabs misalign, and choices wrap badly. Teachers juggle many documents and deadlines, and most aren't Word experts, so fixing the layout eats a lot of their time.

## 2. Solution

A simple web app, built in React, where teachers:

1. fill in the exam details,
2. add tests of standard Philippine exam types,
3. type the questions and answers into structured fields,
4. see a live print preview, and
5. export a clean PDF or Word file. The answer key is a separate copy.

The layout is generated, never hand-formatted, so it can't break.

## 3. Chosen design: Concept A, "Split Desk"

- **Top bar:** logo · editable exam title · save status · paper size switch (Short / Long / A4) · page setup · answer-key switch · Export Word · Export PDF.
- **Left panel (editor):**
  - an "Exam details" card,
  - a list of test cards that open and close (Roman numeral, type, item count, points, plus move up, move down and delete),
  - an "Add a test" grid of type tiles.
- **Right panel (desk):** the live paper preview on a grey background, labelled "Live preview — exactly what will print".
- **Visual style:**
  - font: Inter;
  - colors: ink `#1B2333` · muted `#5B6474` · border `#E3E6EB` · background `#F4F5F7` · accent green `#0F7B5F`;
  - the paper preview uses Times New Roman, with answer-key text in red `#B42318`.
- **Phone width:** the panels stack, the editor first.

The reference prototype is the "A · Split Desk" board on the design canvas.

---

## 4. Feature set (MoSCoW)

### Must have (MVP)

**Exam setup**

- **Exam header**: school, exam title, subject and grade, school year or quarter. Printed at the top of the paper.
- **Student info lines**: Name, Grade & Section, Date, and Score / Total. The total is calculated automatically.

**Building the exam**

- **8 core test types**: Multiple Choice, True or False, Modified True or False, Identification, Identification with word box, Matching Type, Enumeration, Essay.
- **Add, delete and reorder tests**: Roman numerals (Test I, II, III…) update automatically.
- **Add, delete and reorder items** inside a test, with automatic numbering.
- **Editable directions**: each test type starts with sensible default directions the teacher can change.
- **Points per item, per test**: subtotals and the grand total update live.
- **Answer entry per type**: mark the correct choice, TRUE/FALSE switch, underlined word plus its correction, Column B matches, enumeration answers.

**Output**

- **Live print preview** that always matches the printout.
- **Paper sizes**: Short (8.5×11 in), Long (8.5×13 in), A4.
- **Page setup**: top, bottom, left and right margins, in inches (0.25–2 in; default 0.65 top and bottom, 0.7 left and right). They apply to the preview, the PDF and the Word file.
- **Real page breaks in the preview**: a question never splits across two pages.
- **Export PDF**: student copy and answer key, as separate files or combined.
- **Export Word (.docx)**: schools and coordinators often ask for an editable file.

**Saving**

- **Save and open as `.md`** in the Papel Markdown format (section 6), with a version number in the header block.
- **Clear import errors**: for example "Line 42: Test II item 3 has no answer". Never drop content silently.
- **Autosave in the browser** (IndexedDB), so a closed tab or a brownout doesn't lose work.

### Should have (v1.1)

**Editing comfort**

- **Undo / redo**.
- **Duplicate a test or an item**.
- **Bulk paste**: paste a block of numbered questions and have it split into items. This is the biggest time-saver for teachers moving away from Word.
- **Matching decoys**: extra Column B options with no match in Column A.
- **Number items across tests**: optionally number 1–N across the whole exam instead of restarting at 1 for each test.
- **Missing-content warnings**: empty questions, items with no answer, word-box answers that appear twice.

**Layout**

- **Multiple-choice layout**: choices in 1, 2 or 4 columns, picked automatically or set by hand.
- **Font size and font choice**: a few print-safe fonts, plus a compact mode to save paper.
- **Manual page break**: "start this test on a new page".
- **Footer**: page numbers ("Page 1 of 3") and an optional "Prepared by / Checked by" signature block.

**More test types and content**

- **Fill in the Blanks**: the blank sits inside the sentence.
- **Analogy**: "Hot : Cold :: Day : \_\_\_\_".
- **Images in questions**: upload, resize and place. Needs the `.papel` bundle (section 6.5).

**Saving**

- **Save over the same file** with the File System Access API (Chrome and Edge). Firefox and Safari fall back to downloading a new copy.
- **Recent exams list** of drafts saved in the browser.

### Could have

**Exam variations**

- **Set A / Set B**: shuffle the order of items and choices, with an answer key for each set.
- **Filipino / mother-tongue headings**: for example "Pagsusulit I. Pagpipili".

**Planning tools**

- **Table of Specifications (TOS)**: tag each item with a competency and a cognitive level (Bloom's), then generate the TOS automatically.
- **Question bank**: save items by subject or topic and reuse them.
- **Templates**: Quarterly Exam, Summative Test, Long Quiz, with preset tests and points.

**Content and checking**

- **Math and science notation**: fractions, exponents and chemical formulas through an equation editor, not raw LaTeX.
- **Printable answer sheet**: a bubble sheet or answer grid.
- **Item analysis**: enter student scores afterwards to find difficult items.

**Branding and backup**

- **School logo** in the header.
- **Editor accessibility and dark mode** (the printout itself is unaffected).
- **JSON export** as a raw backup for debugging, hidden from regular users.

### Won't have (for now)

- **Accounts, cloud sync, sharing between teachers**: needs a backend, login and data-privacy handling.
- **Online test-taking**: a different product (LMS).
- **Importing existing Word exams**: unreliable; bulk paste covers most of the need.
- **AI question generation**: accuracy and DepEd alignment need careful review first.
- **Real-time collaborative editing**.

---

## 5. Data model

There is **one source of truth**. The editor, preview, PDF export, DOCX export and `.md` file all read from the same object, so they can't drift apart.

```ts
type TestType =
  | "mc"
  | "tf"
  | "mtf"
  | "id"
  | "idbox"
  | "match"
  | "enum"
  | "essay";

interface Exam {
  version: 1;
  header: { school: string; title: string; subject: string; term: string };
  settings: {
    paper: "short" | "long" | "a4";
    margins: { top: number; bottom: number; left: number; right: number }; // inches
    continuousNumbering: boolean;
  };
  tests: Test[];
}

interface Test {
  id: string;
  type: TestType;
  directions: string;
  pointsPerItem: number; // essay: points per prompt
  items: Item[];
  extras?: string[]; // matching decoys (Should have)
}

type Item =
  | { kind: "mc"; q: string; choices: string[]; answer: number } // index into choices
  | { kind: "tf"; q: string; answer: "TRUE" | "FALSE" }
  | { kind: "mtf"; q: string; underlined: string; answer: string } // 'TRUE' or the correction
  | { kind: "id"; q: string; answer: string } // also used by idbox
  | { kind: "match"; q: string; match: string }
  | { kind: "enum"; q: string; count: number; answers: string[] }
  | { kind: "essay"; q: string; rubric?: string };
```

Derived values are **calculated, never stored**:

- Roman numerals and item numbers.
- Points: `pointsPerItem × items`. For Enumeration, use `Σ count × pointsPerItem`.
- The Identification word box: the answers, sorted and with duplicates removed.
- The Column B order for Matching: shuffled with a fixed seed so it stays stable, plus any decoys.
- The answer-key letters.

Store Enumeration answers as an **array**, not a comma-separated string, because answers can contain commas.

---

## 6. Save format: Papel Markdown (`.md`)

### 6.1 Principles

- The file is valid Markdown and stays readable in any text editor or Markdown viewer.
- Markdown is only the container. The exam meaning comes from the conventions below.
- Exporting a file and importing it back must give the same `Exam` object, with nothing lost. Automated tests enforce this.
- The `papel:` version field is required from day one. Older versions must keep importing.

### 6.2 Example

```markdown
---
papel: 1
school: San Isidro Elementary School
title: First Quarterly Examination
subject: Science 6
term: S.Y. 2026–2027
paper: long
marginTop: 0.65
marginBottom: 0.65
marginLeft: 0.7
marginRight: 0.7
continuousNumbering: false
---

## Test I. Multiple Choice {type=mc points=1}

> Read each question carefully. Write the letter of the correct answer on the blank.

1. Which part of the plant makes food through photosynthesis?
   - [ ] Roots
   - [ ] Stem
   - [x] Leaves
   - [ ] Flowers

## Test II. True or False {type=tf}

> Write TRUE if the statement is correct and FALSE if it is not.

1. The Sun is a star.
   Answer: TRUE

## Test III. Modified True or False {type=mtf}

> Write TRUE if the statement is correct. If false, write the word that should replace the underlined word.

1. <u>Arteries</u> carry blood back to the heart.
   Answer: Veins

## Test IV. Identification {type=idbox}

> Choose your answer from the box below.

1. The force that pulls objects toward the center of the Earth.
   Answer: Gravity

## Test V. Matching Type {type=match}

> Match Column A with Column B.

1. Lungs
   Match: Exchange of gases
2. Stomach
   Match: Breaks down food

Extra: Pumps blood

## Test VI. Enumeration {type=enum}

> Enumerate what is being asked.

1. Give the three states of matter.
   Answer: Solid; Liquid; Gas

## Test VII. Essay {type=essay points=5}

> Answer in three to five sentences.

1. Why is it important to protect our forests?
   Rubric: Content 3, Organization 2
```

### 6.3 Rules

- **Header block** (YAML between the `---` lines, at the very top): the exam header and settings, including the page margins in inches (`marginTop`, `marginBottom`, `marginLeft`, `marginRight`). Missing settings fall back to their defaults.
- **`## …` heading** starts a test. `{type=… points=…}` is required.
  - The exporter always writes both. When reading, a missing `points` means 1 (5 for Essay).
  - The title text ("Test I. Multiple Choice") is only for people; numerals are calculated.
  - If the tag is missing, the importer may guess the type from the heading text and must warn when it does.
- **`> …` blockquote** right after the heading holds the directions.
- **Numbered list** items are questions. Lines indented under an item belong to it:
  - `- [ ]` / `- [x]` for Multiple Choice choices; exactly one `[x]`.
  - `Answer:` for tf, mtf, id, idbox and enum. Enumeration answers are separated with `;`, one slot per expected answer. Empty slots are kept (`Answer: Solid; ;`), so the count survives. Write a literal `;` inside an answer with a backslash in front of it.
  - `Match:` for a Matching pair. `Extra:` (not indented, after the list) adds a decoy. The importer accepts `Extra:` anywhere in the test.
  - `Rubric:` for an Essay (optional).
  - `Underlined:` gives the underlined word of a Modified True or False item when that word does not appear in the statement. Otherwise the `<u>` tags carry it.
- **Underlined word** (Modified True or False): `<u>word</u>`. Markdown has no underline, and `__x__` means bold.
- **Escaping:** question text that starts with `1.` or `-`, or that contains `[x]`, must be escaped when exported. Use standard Markdown backslash escapes, and double a literal backslash. Also escape `<u>`, and a line that starts with `Answer:` or another field name. A backslash before punctuation is always read as an escape.
- **Whitespace:** indentation and the spaces around a line are not content. The importer trims them, so a question comes back with each line trimmed.
- **Encoding:** UTF-8 (ñ, ₱, °, en dashes).

### 6.4 Importer behavior

- Be forgiving about whitespace and indentation. Be strict about meaning.
- Return a list of errors and warnings with line numbers. Show them before replacing the current exam.
- Never drop an item silently. If something can't be parsed, keep it as a flagged raw item.
  - A line the importer does not understand is kept at the end of the item's question and reported.
  - A test of an unknown type cannot be kept: it is skipped, with an error naming its line.
- An **error** means something could not be read as written and was filled in or skipped (a missing `Answer:` line, an unknown test type). A **warning** means it was read with a guess, or is harmless (an unknown header field, a guessed type). Empty values are not errors: a draft exam must save and reopen cleanly.
- The messages are shown before the current exam is replaced. Opening also asks first when the current exam has unsaved changes.

### 6.5 Known gaps

- **Images:** a relative link breaks once the `.md` file is moved; base64 bloats the file. Plan a `.papel` zip bundle (`exam.md` + `images/`).
- **Math notation:** needs `$…$` and a renderer. Hide it behind an equation editor.
- **Tables inside questions:** Markdown tables are fragile. Not supported in v1.
- **Layout:** store layout settings in the header block. Markdown alone doesn't guarantee identical printing.
- **Answers in the file:** the `.md` file contains the answer key. Tell teachers it is the teacher's file and shouldn't go to students.

---

## 7. Technical notes

- **Stack:** React with TypeScript. Vite is suggested.
- **State:** one store for the `Exam` object (Zustand or `useReducer`) with undo/redo history. Avoid duplicated state in components.
- **One plugin per test type:** each type is a module with:
  - `Editor` (the editing UI),
  - `Print` (the paper rendering),
  - `toMarkdown` / `fromMarkdown`,
  - `toDocx`,
  - `defaults` (default directions and a blank item).

  Adding Fill in the Blanks or Analogy means adding a module, not editing existing code.

- **Preview and PDF:** decide early.
  - Browser print with print CSS and `break-inside: avoid`: cheap, but less control over page breaks.
  - Paged.js or react-pdf: real pagination and page numbers, more work.

  Whichever you choose, the preview must use the **same** pagination as the export.

- **DOCX:** the `docx` npm package, generated in the browser from the same `Exam` object.
- **Markdown parsing:** `remark` / `unified` (mdast) with a custom pass that turns the syntax tree into an `Exam`, plus `yaml` for the header block.
- **Local storage:** IndexedDB (via `idb`) for autosave and recent exams. File System Access API with a download/upload fallback for `.md` files.
- **Testing:**
  - Export-then-import tests for every test type (`Exam → md → Exam` must be deep-equal).
  - Snapshot tests of the print output.
  - Importer tests with malformed files.
- **Accessibility:** real buttons, inputs and labels. Every control works from the keyboard. Icon-only buttons have `aria-label`s.
- **Offline-first:** after the first load, the app must work with no internet. Consider a PWA.
