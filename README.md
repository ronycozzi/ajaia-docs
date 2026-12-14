# Ajaia Docs

A lightweight collaborative document editor inspired by Google Docs. Built for the Ajaia
AI-Native Full Stack Developer assignment.

**Live demo:** https://ajaia-docs-one-virid.vercel.app
**Demo accounts (no password, pick one on the sign-in screen):**

| User | Email |
|------|-------|
| Alice Martin | alice@ajaia.test |
| Bob Chen | bob@ajaia.test |
| Carol Diaz | carol@ajaia.test |

To test sharing: sign in as Alice, create a document, share it with `bob@ajaia.test`,
then click **Switch user**, sign in as Bob and open it from **Shared with me**.
(Or use a second browser / incognito window to be both users at once.)

## Features

- **Documents:** create, rename (click the title), edit, autosave (~0.8 s after you stop typing), reopen, delete (owner only).
- **Rich text:** bold, italic, underline, strikethrough, H1/H2/H3, bulleted and numbered lists, quotes, undo/redo. Keyboard shortcuts work (Ctrl+B/I/U).
- **File import:** upload a `.txt`, `.md` or `.docx` file (max 2 MB) and it becomes a new editable document. Markdown and Word formatting (headings, bold, lists) is preserved. Other file types are rejected with a clear message.
- **Sharing:** every document has an owner. The owner can share by email as **Can edit** or **Can view**, change the role, or remove access. The dashboard separates **My documents** from **Shared with me**. Viewers get a read-only editor.
- **Helpful extras:** back / forward / home buttons, search and A–Z sort on the dashboard, copy link, make a copy,
  download as Markdown or HTML, print / save as PDF, clear formatting, divider line, word count and reading time.
- **Persistence:** Postgres. Documents are stored as HTML produced by the editor, so formatting survives refresh.

## Run locally

Requirements: Node.js 20+.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 12 tests: access rules, document/sharing flows, file import, markdown export
```

No database setup is needed locally: without `DATABASE_URL` the app uses
[PGlite](https://pglite.dev) (real Postgres compiled to WASM) and stores data in `./.data/`.
The schema and the three demo users are created automatically on first request.

To use a hosted Postgres instead, copy `.env.example` to `.env.local` and set:

```
DATABASE_URL=postgres://...      # any Postgres, e.g. a free Prisma Postgres or Neon database
SESSION_SECRET=any-long-random-string
```

## Deployment

Deployed on Vercel with a free Prisma Postgres database (the Vercel Marketplace integration sets
`DATABASE_URL`). Tables live in their own `ajaia_docs` schema. `SESSION_SECRET` is optional: if unset, a signing key is derived from `DATABASE_URL`. No paid services.

## Project layout

```
app/                    Next.js App Router pages + API route handlers
  api/session           mock sign-in / sign-out (signed cookie)
  api/documents         list / create; [id] get / update / delete; [id]/shares
  api/import            multipart upload -> new document
components/             DocEditor (TipTap), SharePanel, DashboardActions, ...
lib/
  access.ts             pure permission rules (owner / editor / viewer)
  documents.ts          data access + authorization + validation
  importer.ts           .txt / .md / .docx -> HTML
  db.ts, schema.ts      Postgres driver selection, schema + seed
  session.ts            HMAC-signed session cookie
tests/                  Vitest suites (run against in-memory Postgres)
```

## Status

**Working end to end:** everything listed under Features, on the live deployment.

**Intentionally not built:** real authentication (mocked by design, see ARCHITECTURE.md),
real-time co-editing (last write wins), comments, version history.

**Next 2–4 hours:** version history (snapshot table + restore), importing into an existing draft,
presence indicators via polling or websockets, and an end-to-end Playwright test of the
share flow in CI.
