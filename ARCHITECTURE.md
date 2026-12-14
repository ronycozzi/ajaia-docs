# Architecture note

## Goal for the timebox
Ship one coherent, deployed product slice — create → edit with formatting → import a file →
share with another user → reopen later — with correct access rules, rather than many shallow features.

## Stack and why
| Choice | Reason |
|---|---|
| **Next.js 15 (App Router) + TypeScript** | One codebase for UI and API, trivial Vercel deploy, server components render the dashboard with no client fetch. |
| **TipTap 3 (ProseMirror)** | Mature rich-text engine with schema-based content; gives a usable editor fast and drops any markup outside its schema. |
| **Postgres** (Prisma Postgres in prod, **PGlite** locally/tests) | Relational data (users, documents, shares) fits SQL. PGlite is real Postgres in-process, so reviewers run locally with zero setup and tests hit the same SQL as production. Tables sit in an `ajaia_docs` schema. |
| **Route handlers + a small data layer** | `lib/documents.ts` is the single place where reads/writes happen, and every function takes the acting `userId` and checks permissions first. |

## Data model
```
users(id, email, name)                       -- 3 seeded demo users
documents(id, owner_id → users, title, content HTML, version, last_edited_by, created_at, updated_at)
document_versions(id, document_id → documents ON DELETE CASCADE, title, content, created_by, reason, created_at)
document_presence(document_id, user_id, seen_at)   -- heartbeat, 20 s window
document_shares(document_id → documents ON DELETE CASCADE, user_id → users, role 'editor'|'viewer')
  PRIMARY KEY (document_id, user_id)          -- one share per user, upsert to change role
```

## Access model
`lib/access.ts` resolves a role per (document, user): **owner**, **editor**, **viewer** or none.
- View: any role. Edit: owner/editor. Share/unshare and delete: owner only.
- A user with no access gets **404, not 403**, so document IDs don't leak existence.
- Enforced on the server for every API call; the UI only mirrors it (hides toolbar, read-only banner).

## Key decisions and tradeoffs
- **Mocked auth.** A signed (HMAC) httpOnly cookie identifies one of three seeded users. Real auth
  (OAuth/passwords) adds time without showing anything about the product problem. The session layer is
  isolated in `lib/session.ts`, so swapping in a real provider touches one file.
- **Store HTML, not ProseMirror JSON.** Imports (Markdown/Word) naturally produce HTML, and HTML is
  portable for a future export. The editor re-parses it through its schema on load; imported HTML is
  additionally stripped of scripts/handlers before storage. Size limits: 1 MB per document, 2 MB per upload.
- **Autosave with optimistic concurrency.** Saves 800 ms after typing stops, shows status, retries on
  network/5xx errors, stops on 4xx (e.g. access revoked), and warns before closing the tab with unsaved
  changes. Each document has an integer `version`; a save carries `baseVersion` and the UPDATE only matches
  `WHERE version = $base`. A stale save gets **409** with the latest document, so two editors can't silently
  overwrite each other. I chose this over a CRDT (Yjs) because it is small, testable and correct for the timebox;
  CRDT co-editing is the natural next step.
- **Live presence via polling, not websockets.** A 4-second heartbeat (`document_presence` table) returns who
  else is here and the latest version. Idle clients pull new content automatically; clients with local edits get
  the conflict prompt instead. Polling works on serverless (Vercel) with no extra infrastructure.
- **Version history.** `document_versions` stores a snapshot of the previous state at most every 5 minutes or when
  the author changes. Restoring first snapshots the current state (reason `before-restore`), so it is undoable.
  Previews render through the read-only editor schema, never as raw HTML.
- **Import creates a new document** rather than attaching files: it is the most product-relevant flow
  and needs no blob storage.
- **Roles (viewer/editor)** and **export (Markdown/HTML/print-to-PDF)** were cheap once the core worked, so
  they're included (optional stretch items). Export runs in the browser, so no extra server code.

## Testing
Vitest, 16 tests in 5 suites (CI runs type-check, tests and build on every push):
- `access.test.ts` – pure permission matrix.
- `documents.test.ts` – integration against in-memory Postgres: persistence of formatted content,
  404 for unshared docs, viewer can't edit, editor can edit but can't re-share/delete, unshare revokes.
- `importer.test.ts` – text escaping, Markdown conversion + script stripping, unsupported/empty files.
- `markdown.test.ts` – HTML → Markdown export.
- `collaboration.test.ts` – stale save → 409 with latest doc, version snapshots + restore (+ undo), viewers can't restore, presence.

## What I'd do next
CRDT co-editing (Yjs + websockets), comments, Playwright E2E for the share flow, rate limiting, real auth.
