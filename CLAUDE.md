# OfflinePixels: AI Instructions

Free static tools for working with images and files. Pure HTML/CSS/JS, no framework, no backend, no build step required.

**Analytics:** Google Tag Manager loads only through the owner-switch loader. Read "Owner switch (GA4)" at the end of this file before touching analytics, the GTM tag, or a page head.

## Core rules

- **Everything runs in the browser.** Files are never uploaded. Use File, Blob, canvas, and Web APIs only. If a tool cannot work client-side, do not build it.
- **The video script writer** (`video-script-writer/`) is a whole workspace, not a file tool: its scripts live in the browser's IndexedDB (`video-scripts`), its styles sit under `.sw` in the stylesheet, and script text never goes to analytics. The newsletter maker (`newsletter-maker/`, styles under `.nl`, modules in `js/newsletter/`, IndexedDB `newsletters`) follows the same pattern. On both pages the workspace runs edge to edge and the tab bar is not fixed. Both sit in the Creators section, and the top of the home page shows them as slides (`#slides`, `js/lib/initSlides.js`); a slide's background video loads only when the slide is shown, never under reduced motion or data saving, and stays under about 700 KB.
- **One tool per folder:** `<tool-slug>/index.html`, a real static page (good for SEO and direct links). Link every tool from the root `index.html`.
- **One function per file in `js/`.** Shared helpers go in `js/lib/`, each tool's page wiring goes in `js/tools/init<ToolName>.js`. Keep files short, with a one-line comment on why the file exists.
- **Dark top, light body, fast UI.** One theme for the whole site: the header, the heading area of each page (`.hero` on the home page, `.head` on tool pages), the card thumbnails, and the footer are near-black with light text. Everything below sits on warm paper (`--bg`) with dark text. Never make a page all white or all black. One green accent (`--accent`) stands for "private". Each tool is tied to one of the fifty-eight sample pictures in `img/` (`sample-N.webp`, 480px wide, kept under about 50 KB each; classes `w1` to `w58` in the stylesheet; add new ones to the `--wash` list too) and takes its color from that picture, so tools are easy to tell apart at a glance. The home page is a file drop sheet in the hero, then folder tab sections of tool cards laid out like a video grid: a thumbnail that shows the tool at work on the tool's own sample picture, then the tool's color tile, name, and one line. Tool pages show the tool's picture beside the heading and use its color on the heading underline, the main button, the tool box tint, and links to the tool. Give a new tool a picture no other tool in its home page section uses. No shadows, web fonts, or CSS frameworks. Motion is for showing what a tool does or answering an action: tool cards (home page and Related tools) animate their thumbnail while hovered or on screen (`js/lib/playInView.js`), and short feedback like the lock button is fine. Every animation stops under `prefers-reduced-motion`. The light page and dark parts carry a faint dot grid texture; boxes and buttons stay flat. One stylesheet: `css/style.css`, colors as CSS variables (light values on `:root`, dark values on the dark parts, no theme switch). Must fit a 360px wide phone with no sideways scroll.
- **The browser enforces it.** Every page has a `Content-Security-Policy` meta tag (`connect-src 'self' blob: data:`) right after the viewport tag, so page code cannot send anything to another site. The only other hosts it allows are Google Analytics (`https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com`), for the Google Tag Manager tag (`GTM-M7K23X3B`) that every page loads right after the CSP tag, through the inline owner-switch loader (see "Owner switch (GA4)"). Keep both on every new page and never allow any other host. One exception, outside the CSP: the device to device sharing (`share-files/`, `js/lib/newPeer.js`) asks Google's STUN server (`stun:stun.l.google.com:19302`) for each browser's public address so WebRTC can connect across networks. The video script writer's optional co-edit (`js/scriptwriter/peer.js`) and the newsletter maker's "Invite an editor" (`js/tools/initNewsletter.js`) do the same, with codes or links passed by hand. It sees addresses only; files go browser to browser. Do not add a TURN or relay server, since that would carry the files. Never pass file names or file contents to `dataLayer` or `gtag`. Tool events go through `js/lib/track.js`, which only lets plain words and numbers through (button names, counts, file kinds), never names, contents, or sizes. The how-it-works page tells visitors about the visit statistics; keep that true.
- **Selling point: no uploads, no servers.** Every page says it plainly. Only claim what is true and checkable (do not add claims about cookies or tracking unless they stay true).
- **No em-dashes or en-dashes** in any rendered text, titles, or meta descriptions. Use commas, periods, colons, or parentheses.
- **No emojis** in code, content, or commit messages.
- **Third-party libraries:** only when the browser cannot do it natively (e.g. PDF, HEIC, ZIP). Vendor them into `js/vendor/` rather than loading from a CDN, so the site keeps working without upkeep.

## Layout

```
index.html               # home: tool cards by category
how-it-works/index.html  # explains the no server claim
llms.txt                 # plain summary for AI assistants
js/vendor/               # third-party libraries (see its README.md)
css/style.css
js/lib/<helper>.js       # shared helpers, one function each
js/tools/init<Tool>.js   # page wiring for one tool
js/scriptwriter/          # the video script writer's own modules (storage, timing, exports, co-edit), no DOM
js/newsletter/            # the newsletter maker's own modules (storage, templates, compiler, stats), no DOM
<tool-slug>/index.html   # one page per tool
```

## Adding a tool

1. Create `<tool-slug>/index.html` (copy `resize-image/index.html` as the template). Keep the same parts in the same order:
   - head: unique `<title>` (60 characters or less, ends with "No Upload | OfflinePixels"), unique meta description (155 characters or less), Open Graph tags, canonical link and `og:url` with the full https://offlinepixels.com address, `og:image` (`/img/og.png`), JSON-LD with `WebApplication` (with `url`), `FAQPage`, and `BreadcrumbList` matching the crumbs. Add the page to `sitemap.xml`
   - body: site header, then inside `<div class="head">` (the dark band): breadcrumbs, one `<h1>`, lead, the "No upload, no server" line. After it: the tool form (between the `<!-- tool -->` comments), "How to" steps, "Private by design", "Questions" (three FAQs that match the JSON-LD), "Related tools", site footer (with the "Built by artivicolab.com" credit)
2. Add `js/tools/init<Tool>.js` and any new helpers in `js/lib/`. Image tools call `previewPicks(input)` so picked images show as thumbnails, and fill each result row with `resultItem(li, blob, name, detail)` (thumbnail, details, Download button). The main action button has `id="go"`.
3. Add a card in the root `index.html` (with the tool's `w` color class) and a line in `llms.txt`. Copy a neighbouring card: tools get an icon from the SVG sprite at the top of the page (add a `<symbol>` if none fits), single format converters get the `pair` format chips instead. Build the card's thumbnail (`.demo`) from the shared pieces in the stylesheet (`pic`, `page`, `tags`, `zipbox`) so it shows what the tool does. On the card's `<li>`, put extra search words in `data-k`, and in `data-for` list the file kinds the tool accepts (`jpg png webp heic avif svg gif tiff bmp pdf zip`, or `any`) so the home page drop box suggests it. End the tool page with the `initHandoff.js` script tag, after the tool's own script, so a file picked on the home page arrives in the tool. That script also adds the bottom tab bar (`js/lib/addTabBar.js`: Tools, Convert, Open file, Compress, Merge PDF), which is fixed to the bottom of every page like a phone app. The same script adds a "try the example picture" button to tools that accept JPG.
4. Test with `npm start` and a real file.

## Version mark

The header shows `v<N>` from `js/version.js` (`js/lib/showVersion.js`). The pre-commit hook in `.githooks/` rewrites that file on every commit with the commit number and time; in a fresh clone turn it on with `git config core.hooksPath .githooks`. If the server has a newer number than the page, the mark turns red: the browser is showing a cached copy.

## Owner switch (GA4)

- **What it does:** opening any page with `?owner-gradi-7429` (https://offlinepixels.com/?owner-gradi-7429) saves localStorage `owner-gradi-7429` = `1` in that browser; from then on GTM (`gtm.js`, and so GA4) is never loaded on that device: no request to googletagmanager.com or google-analytics.com, nothing counted. https://offlinepixels.com/?owner-gradi-7429=off removes the flag. Nothing is shown to anyone (no banner, no message).
- **Where it lives:** the first `<script>` after the CSP meta tag in every HTML page (all `*/index.html` and `404.html`), a one-line inline function. It reads the parameter, sets or removes the flag, and only then creates the `gtm.js?id=GTM-M7K23X3B` script element. The plain `<script>` after it (`window.dataLayer` and the `gtag` stub) still runs everywhere, so `js/lib/track.js` and any `dataLayer.push` or `gtag()` call never throw; with no GTM loaded they are just ignored.
- **Live host only:** the loader adds GTM only when `location.hostname` is `offlinepixels.com` or `www.offlinepixels.com`. Localhost, `npx serve`, GitHub Pages preview hosts and copies of the site load nothing. If localStorage throws, nothing loads either.
- **Test opt-in:** a browser test that needs GTM on another host sets localStorage `ga-local` = `1` (for example in a Playwright init script). The owner flag still wins over it.
- **Rule for future work:** every new page copies the head of a neighbouring page, including this loader, unchanged, right after the CSP tag. Never add a plain `<script src="https://www.googletagmanager.com/...">`, a second GTM or gtag.js loader, or any GA sender that skips this check. A tag change (new container ID, GA4 config) is made inside the loader, in every page at once (a find and replace across every `*.html`).
- **Verify:** `grep -rl 'gtm.js?id' --include='*.html' .` must list only files whose loader starts with `var k='owner-gradi-7429'`, and `grep -rn '<script async src="https://www.googletagmanager' --include='*.html' .` must print nothing. In headless Chrome, route `https://offlinepixels.com/*` to the local files and count requests to googletagmanager.com: a normal visit loads `gtm.js`; after `?owner-gradi-7429`, two other pages make 0 requests; after `?owner-gradi-7429=off` it loads again; on `localhost` it never loads.
