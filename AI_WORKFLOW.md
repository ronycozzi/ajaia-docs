# AI workflow note

## Tools used
- **Claude (Anthropic)** as a pair programmer with shell and browser access: planning, scaffolding,
  first drafts of code, tests and docs, running builds/tests, and browser smoke tests.
- **Playwright** (driven by the AI) for headless checks of the real editor on the live deployment.

## Where AI materially sped things up
- Turning the brief into a scoped plan and data model in minutes.
- Boilerplate: route handlers, the TipTap toolbar, styles, README skeleton.
- Integration tests for the sharing rules — tedious to write by hand but important.
- Fast design iterations: I asked for a more distinctive UI, then for simpler typography and calmer colors,
  and reviewed screenshots after each change.

## What I changed or rejected
- **Dependency versions:** the first install pulled TypeScript 7, which Next.js 15 doesn't support yet,
  so I pinned TypeScript 5. TipTap 3 already includes Underline in StarterKit, so the extra extension was removed.
- **Bug caught by smoke testing:** the first DB layer crashed because PGlite's data folder didn't exist, and a
  failed connection was cached forever. Fixed both.
- **Security choices:** 404 instead of 403 for documents a user can't access (no existence leak). Autosave
  originally retried every failure; changed to stop and show the error on 4xx (e.g. access revoked).
- **Infrastructure:** rejected a paid database plan suggested by the setup flow; used a free Prisma Postgres
  database and put all tables in their own `ajaia_docs` schema.
- **Scope:** rejected real auth and real-time co-editing to finish, deploy and test the core flow.

## How I verified correctness and UX
- `npm test`: 16 tests run the data layer against real Postgres (PGlite), not mocks.
- `next build` with type checking on every change.
- API smoke tests with curl: sign-in, create, import `.md`, share, reject `.png`, reject invalid JSON.
- End-to-end browser test on the **live** URL: Alice creates a doc with H1, bold and a list, reloads (content
  persists), shares as viewer with Bob; Bob sees it under "Passed to you" and the editor is read-only;
  Carol (no access) gets 404.
- Two-browser test of collaboration: presence shows "Bob is here", an idle editor picks up Bob's save, a
  simultaneous edit produces the 409 prompt and "Keep mine" saves cleanly, history restore works.
- Caught a real bug this way: the presence effect re-ran when the editor initialised, and its cleanup
  ("leave") raced the next heartbeat, hiding the other user for up to 4 s. Fixed by reading the editor from a ref.
- Manual review of every screen as owner, editor and viewer.
