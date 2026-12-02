# Personal site — Daksh Shrivastav

Static site, no build step. Serve the folder with any static server, e.g.
`python3 -m http.server 8000`, then open http://localhost:8000.

Before building or changing UI, read `docs/animations.md` (learned motion and
layout rules); `docs/` also holds the design reference kit.

## Layout

```
index.html            home (dashboard, résumé picker, contact form)
blog.html             writing index
design.html           portfolio placeholders
software.html
hardware.html
css/styles.css        all site styles
js/                   page scripts, loaded via <script> tags (no modules)
resumes/              tailored résumé PDFs — see resumes/README.md
docs/                 design reference (Folio × Metro component kit, skill package)
```

Pages stay at the root so their URLs don't change. Paths inside the scripts
(`blog.html`, `blog/<slug>.html`, `resumes/*.pdf`) resolve against the page URL,
not the script location.

## Adding content

- **Blog post:** add an entry to `js/posts.js` (newest first) and create
  `blog/<slug>.html`. The home Writing panel and blog.html both read that list.
- **Résumé:** drop the PDF into `resumes/` using the exact filenames listed in
  `resumes/README.md`; the picker shows a Download button once the file exists.