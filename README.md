# jean-site

Personal portfolio site for Jean Ambait, with an AI assistant grounded in resume data.

## Structure

- `index.html` — main portfolio page (hero, skills snapshot, projects, personal projects, about, contact) plus the Ask Jean pop-up dialog
- `main.js` — renders portfolio content from `public/website-resume.json` and drives the Ask Jean pop-up
- `resume.html` — plain resume page (work details only)
- `resume.js` — renders work history from `public/website-resume.json`
- `styles.css` — site styles
- `public/website-resume.json` — single source of truth for portfolio and resume content, including personal projects
- `netlify/functions/chat.mjs` — Netlify Function serving `POST /api/chat`
- `netlify/functions/chat-lib.mjs` — context builder, validation, rate limiting, Gemini client, and keyword fallback
- `netlify.toml` — Netlify build and function config (includes `public/website-resume.json` in the function bundle)
- `tests/chat.test.mjs` — Node test suite for the chat function
- `.github/workflows/ci.yml` — runs JSON validation, syntax checks, and tests on pull requests and pushes to `main`
- `assets/` — images and favicon

## Local development

Serve the folder with any static file server, then open the site in a browser.

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/` for the portfolio and `http://localhost:8000/resume.html` for the resume page.

Open the Ask Jean pop-up with the floating button (bottom right). It requires a running Netlify Functions environment for `/api/chat`; with `netlify-cli` installed globally, run `netlify dev` to serve both the site and the function locally.

## AI assistant

`POST /api/chat` accepts `{ "message": "...", "history": [{ "role": "user" | "assistant", "content": "..." }] }` and returns `{ "answer": "...", "sources": [...], "mode": "ai" | "fallback" }`.

- Answers are grounded strictly in `public/website-resume.json`; the model is instructed not to invent facts and to cite the sections it used.
- Set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, default `gemini-2.5-flash`) in Netlify environment variables to enable AI answers via the free Gemini API tier.
- Without a key, or when the AI quota/rate limit is hit, the endpoint falls back to keyword search over the same JSON and still returns cited sources.
- Input is capped at 500 characters with up to 6 prior turns, and requests are rate-limited per IP (10 per minute, best-effort on serverless).

## Tests

```sh
node --test
```

## Notes

- No build step, project dependencies, or database required; the function uses Node built-ins and `fetch`.
- Content is loaded via JavaScript `fetch`, so opening the HTML files directly may not load JSON data in some browsers.
- `styles.css` is edited manually.
