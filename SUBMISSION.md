# Submission — Rony Cozzi

| Item | Where |
|---|---|
| Live product | LIVE_URL_PLACEHOLDER |
| Source code | `ajaia-docs/` folder in this Drive folder (also on GitHub, see README) |
| Setup & run instructions | `README.md` |
| Architecture note | `ARCHITECTURE.md` |
| AI workflow note | `AI_WORKFLOW.md` |
| Walkthrough video URL | `VIDEO_URL.txt` |
| Screenshots | `screenshots/` |

**Test accounts:** alice@ajaia.test, bob@ajaia.test, carol@ajaia.test. No password: pick one on the sign-in page.

**Working:** create, rename, edit with rich text, autosave and reopen; import .txt/.md/.docx; owner shares
as editor or viewer, revokes access; "My documents" vs "Shared with me"; Postgres persistence; 11 automated tests.

**Incomplete / deprioritized:** real authentication (mocked), real-time co-editing (last write wins),
comments, version history, export.

**Next 2–4 hours:** version history, Markdown/PDF export, presence indicators, Playwright E2E in CI.
