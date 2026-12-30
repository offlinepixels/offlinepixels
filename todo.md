# TODO

Tools to build, roughly in priority order. Every tool must run fully in the browser.
Mark items `[x]` when the page is live and linked from the root `index.html`.

## Image tools (native canvas, no library)

- [x] Convert image (PNG, JPG, WebP)
- [x] Resize image (by pixels or percent, keep aspect ratio)
- [x] Compress image (JPG/WebP quality slider, show before and after size)
- [x] Crop image
- [x] Rotate and flip image
- [x] Strip EXIF / metadata (re-encode through canvas)
- [x] Image to Base64 / data URI
- [x] Favicon generator (PNG sizes 16, 32, 180, 192, 512)
- [x] Bulk convert / resize (many files at once)

## Image tools (need a vendored library)

- [x] HEIC to JPG/PNG (heic2any or libheif)
- [x] Images to PDF (jsPDF or pdf-lib)
- [x] Download bulk results as ZIP (fflate)

## PDF tools (pdf-lib, pdf.js)

- [x] Merge PDFs
- [x] Split PDF / extract pages
- [x] PDF to images (pdf.js)
- [x] Rotate PDF pages

## File tools

- [x] Create ZIP from files
- [x] Extract ZIP
- [x] File info (type, size, MIME, magic bytes)
- [x] Hash a file (SHA-1, SHA-256 via SubtleCrypto)

## Round 2 (search friendly additions)

- [x] Single format pages: JPG to PNG, PNG to JPG, WebP to JPG, WebP to PNG, JPG to WebP, PNG to WebP, AVIF to JPG
- [x] SVG to PNG (any width, stays sharp)
- [x] Watermark image (corner, center, or tiled text)
- [x] Organize PDF (page previews, reorder, delete, reverse, repeat pages)
- [x] Add page numbers to PDF (upright on rotated pages)
- [x] Convert image hub: open PNG, JPG, WebP, AVIF, GIF, BMP, ICO, SVG, HEIC, TIFF, PSD; save PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO, SVG; per-file format, skip or copy same format, background color, keep animation, pages and layers, SVG scale, quality defaults per format, bigger-file warning with keep original, before and after compare, name suffix, tool hints
- [x] Photo editing section: Change image DPI, Add border, Adjust image (brightness, contrast, saturation), Round corners
- [ ] Photo editing ideas: blur or pixelate a part, join images side by side, color picker, sharpen, add text, print size calculator
- [ ] Test the converter on Safari and Firefox (animated WebP reading needs ImageDecoder; Safari cannot save WebP, so WebP output fails there with a clear error)
- [ ] Ideas: PDF watermark, grayscale image, GIF to PNG frames, PNG to ICO page, image color picker

## Site

- [x] Redesign: header, footer, home page cards, tool page layout, dark mode
- [x] SEO on every page: titles, descriptions, Open Graph, JSON-LD (WebApplication, FAQPage), how-to steps, FAQs, related tools
- [x] `how-it-works/` page, `llms.txt`, `404.html`, `favicon.svg`, `robots.txt`
- [x] Short "how it works / privacy" blurb on each tool page (files never leave your device)
- [x] Once the domain is known: canonical links, `og:url`, BreadcrumbList JSON-LD, `sitemap.xml`, Sitemap line in `robots.txt`, full URLs in `llms.txt`
- [x] Social share image (`og:image`, 1200 x 630)
- [ ] Submit the sitemap in Google Search Console and Bing Webmaster Tools
- [ ] Test every tool on mobile Safari and Chrome (Safari cannot save WebP: confirm the error message shows)

## Video script writer (2026-12-16)

- [x] Brought in as a copy (the original project is untouched), restyled to the site, own Creators section and jumbotron on the home page
- [x] Added here: scrolling teleprompter, forms in place of prompt boxes, a check that refuses an impossible pace
- [ ] Co-edit between two real devices still needs a hands-on test

## Newsletter maker (2026-12-16)

- [x] Brought in as a copy of Pressdown (the original project is untouched), restyled to the site, full page workspace
- [x] Home page special is now two slides: script writer, then newsletter maker over a background video
- [ ] Invite an editor between two real devices still needs a hands-on test
- [ ] Paste the copied HTML into a real newsletter platform once

## Online sound recorder (2026-12-29)

- [x] Brought in from ~/car-noise, restyled to the site, in Creators and first on the home page slides, with FAQ
- [x] Learns the visitor's sounds from hand fixes, and edits are heard while the beat plays
- [x] Opens like an app from the home screen (needs a connection to open; no service worker yet)
- [ ] Try it on a real iPhone and Android phone (mic, playback with the silent switch on, saving files)
- [ ] Try Safari and Firefox on a computer
- [ ] Open a saved MIDI file in GarageBand or FL Studio

## Round 3 (from "Tool Ideas v17", 2026-12-16)

Build order: the top 20 first. Spare pictures: none left, so new tools reuse a picture from another home page section (allowed: only the same section must not share). sample-42 is kept for the red eye remover. No AI where possible; AI tools are optional and last.
Big libraries (ffmpeg.wasm, OpenCV.js, Tesseract.js, models) are vendored and load only when needed.

- [x] Count tools in code (home total, chips, section headings)
- [x] 1 Magic resize: one picture plus a headline to every social size, ZIP
- [x] 2 Quote and meme card maker
- [x] 3 Screenshot markup (arrows, boxes, steps, text, highlight, blur, cover; paste and copy; w15 picture shared with WebP to JPG in Convert)
- [x] 4 Before and after maker (side by side, slider GIF)
- [x] 5 Batch editing (resize, look, watermark, format, JPG size limit, rename; ready made and saved recipes; w33 shared with Convert)
- [x] 6 Compress PDF to a target size (keep text: recompress JPEG photos inside; smallest: pages as JPG; size limits in thousands of bytes; w56 shared with Video)
- [x] 7 Video compressor with live size estimate (Mediabunny and WebCodecs first; ffmpeg.wasm, about 10 MB, is offered only when the browser cannot do a job, on every video tool)
- [x] 8 Video to GIF (done), MP4 to MP3 (done), MOV to MP4 (done), MP3 to MP4 (done), Extract audio (done), Video to text with Chrome on-device speech (done), trim video (done)
- [x] 9 Image to text (OCR, Tesseract.js 7 vendored, English only; pictures, pasted screenshots, scanned PDFs; w45 shared with PDF tools). More languages later (each about 3 MB)
- [x] Camera to text (asked for 2026-12-21): live text from the camera with no photo taken, Tesseract on a frame about once a second; w30 shared with PDF tools
- [ ] 10 Remove background (AI, optional)
- [x] 11 Screen recorder
- [x] 12 QR code generator and reader
- [x] 13 Add text to image (text on photo mode in the quote and meme maker, with its own page)
- [x] 14 Passport photo maker (country sizes, print sheet)
- [x] 15 Form photo and signature resizer (50 KB, 20 KB pages)
- [x] 16 No crop (fit to square, blurred border)
- [x] 17 Signature maker (draw or type, transparent PNG)
- [x] 18 Protect, unlock, sign PDF: protect-pdf (AES-256 via @cantoo/pdf-lib, checked in pdf.js and Apple PDFKit; w9 shared with Image tools) and sign-pdf (draw, type, or picture; tap to place on any page, rotated pages too; w40 shared with the signature maker in Image tools)
- [x] 19 Collage maker (grid, one big, side by side, stacked; drag to frame, tap two to swap; w14 shared with Files)
- [x] 20 Photo to sketch / cartoon (pencil, color pencil, cartoon, comic ink; no AI; w53 shared with Video)

Later: watermark PDF, fill PDF forms, PDF to text, JPG to PDF page, extract images from PDF, crop and grayscale PDF;
blur faces and redact, Instagram grid splitter, color picker and palette, upscale, screenshot beautifier, SVG optimizer,
profile picture maker, pixel art, compare two images, GIF to MP4, extract frames from video, images to video;
encrypt a file with a password, EXIF viewer, file splitter and joiner; webcam, microphone test, voice recorder;
audio converter, ringtone maker; document scanner, ID card front and back, photo print layout, product photo on white;
Base64 text, JSON formatter, color converter, password generator, CSV to JSON, word counter, text compare;
Canva style: design editor, templates by size, text effects, mockups, styled frames, brand kit, animated text;
Photoshop style: healing brush, curves and levels, blend modes, perspective fix, effects (tilt shift, duotone, glitch);
AI (optional, last): magic eraser, background blur, colorize, old photo restore, text behind image, subtitles.
Whole site: works offline with a service worker.

Very last: Red eye remover. Already built and tested, parked in `parked/red-eye-remover/` (not in git, see its README.md); it uses sample-42.
