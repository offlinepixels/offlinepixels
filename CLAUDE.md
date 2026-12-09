# FileFormats: AI Instructions

Free static tools for working with images and files. Pure HTML/CSS/JS, no framework, no backend, no build step required.

## Core rules

- **Everything runs in the browser.** Files are never uploaded. Use File, Blob, canvas, and Web APIs only. If a tool cannot work client-side, do not build it.
- **One tool per folder:** `<tool-slug>/index.html`, a real static page (good for SEO and direct links). Link every tool from the root `index.html`.
- **One function per file in `js/`.** Shared helpers go in `js/lib/`, each tool's page wiring goes in `js/tools/init<ToolName>.js`. Keep files short, with a one-line comment on why the file exists.
- **Craigslist-simple UI.** White background, `#06c` links, `#333` header, plain borders. No shadows, rounded cards, animations, or CSS frameworks. One stylesheet: `css/style.css`.
- **No em-dashes or en-dashes** in any rendered text, titles, or meta descriptions. Use commas, periods, colons, or parentheses.
- **No emojis** in code, content, or commit messages.
- **Third-party libraries:** only when the browser cannot do it natively (e.g. PDF, HEIC, ZIP). Vendor them into `js/vendor/` rather than loading from a CDN, so the site keeps working without upkeep.

## Layout

```
index.html               # tool list
css/style.css
js/lib/<helper>.js       # shared helpers, one function each
js/tools/init<Tool>.js   # page wiring for one tool
<tool-slug>/index.html   # one page per tool
```

## Adding a tool

1. Create `<tool-slug>/index.html` (copy `convert-image/index.html` as the template): unique `<title>` and meta description.
2. Add `js/tools/init<Tool>.js` and any new helpers in `js/lib/`.
3. Add a link in the root `index.html`.
4. Test with `npm start` and a real file.
