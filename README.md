# jean-site

Personal portfolio site for Jean Ambait.

## Structure

- `index.html` — main portfolio page (hero, skills snapshot, projects, personal projects, about, contact)
- `main.js` — renders portfolio content from `public/website-resume.json`
- `resume.html` — plain resume page (work details only)
- `resume.js` — renders work history from `public/website-resume.json`
- `styles.css` — site styles
- `public/website-resume.json` — data used by the main site
- `assets/` — images and favicon

## Local development

Serve the folder with any static file server, then open the site in a browser.

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/` for the portfolio and `http://localhost:8000/resume.html` for the resume page.

## Notes

- No build step or package install required.
- Content is loaded via JavaScript `fetch`, so opening the HTML files directly may not load JSON data in some browsers.
- `styles.css` is edited manually.
