# Submission — Rony Cozzi

| Item | Where |
|---|---|
| Live product | https://ajaia-docs-one-virid.vercel.app |
| Source code | `ajaia-docs-source.zip` in this folder, and https://github.com/ronycozzi/ajaia-docs |
| Setup & run instructions | `README.md` |
| Architecture note | `ARCHITECTURE.md` |
| AI workflow note | `AI_WORKFLOW.md` |
| Walkthrough video URL | `VIDEO_URL.txt` |
| Screenshots | `1-sign-in.png` … `7-mobile-dashboard.png` (incl. live presence and version history) |

**Test accounts:** alice@ajaia.test, bob@ajaia.test, carol@ajaia.test. No password: pick one on the sign-in page.

**Working:** create, rename, edit with rich text, autosave and reopen; import .txt/.md/.docx; owner shares
as editor or viewer, revokes access; "My documents" vs "Shared with me"; Postgres persistence; live presence + auto-refresh; 409 conflict protection; version history with restore;
export to Markdown/HTML/PDF; search; 16 automated tests + GitHub Actions CI.

**Incomplete / deprioritized:** real authentication (mocked), character-level CRDT co-editing, comments.
The walkthrough video was recorded before presence, conflict protection and version history were added — see README.

**Next 2–4 hours:** CRDT co-editing (Yjs), comments, Playwright E2E in CI.
