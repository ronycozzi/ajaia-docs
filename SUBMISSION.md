# Submission — Rony Cozzi

| Item | Where |
|---|---|
| Live product | https://ajaia-docs-one-virid.vercel.app |
| Source code | `ajaia-docs-source.zip` in this folder, and https://github.com/ronycozzi/ajaia-docs |
| Setup & run instructions | `README.md` |
| Architecture note | `ARCHITECTURE.md` |
| AI workflow note | `AI_WORKFLOW.md` |
| Walkthrough video URL | `VIDEO_URL.txt` |
| Screenshots | `1-sign-in.png` … `5-viewer-read-only.png` |

**Test accounts:** alice@ajaia.test, bob@ajaia.test, carol@ajaia.test. No password: pick one on the sign-in page.

**Working:** create, rename, edit with rich text, autosave and reopen; import .txt/.md/.docx; owner shares
as editor or viewer, revokes access; "My documents" vs "Shared with me"; Postgres persistence; 11 automated tests.

**Incomplete / deprioritized:** real authentication (mocked), real-time co-editing (last write wins),
comments, version history, export.

**Next 2–4 hours:** version history, Markdown/PDF export, presence indicators, Playwright E2E in CI.
