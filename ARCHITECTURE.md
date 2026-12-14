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
documents(id, owner_id → users, title, content HTML, created_at, updated_at)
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
- **Autosave with debounce, last write wins.** Saves 800 ms after typing stops, shows status
  (Saving… / All changes saved / error), retries on network/5xx errors, stops on 4xx (e.g. access revoked),
  and warns before closing the tab with unsaved changes. No CRDT/real-time merge — out of scope for 4 hours.
- **Import creates a new document** rather than attaching files: it is the most product-relevant flow
  and needs no blob storage.
- **Roles (viewer/editor)** and **export (Markdown/HTML/print-to-PDF)** were cheap once the core worked, so
  they're included (optional stretch items). Export runs in the browser, so no extra server code.

## Testing
Vitest, 12 tests in 4 suites:
- `access.test.ts` – pure permission matrix.
- `documents.test.ts` – integration against in-memory Postgres: persistence of formatted content,
  404 for unshared docs, viewer can't edit, editor can edit but can't re-share/delete, unshare revokes.
- `importer.test.ts` – text escaping, Markdown conversion + script stripping, unsupported/empty files.
- `markdown.test.ts` – HTML → Markdown export.

## What I'd do next
Version history, real-time presence, Playwright E2E for the share flow, rate limiting, real auth.
