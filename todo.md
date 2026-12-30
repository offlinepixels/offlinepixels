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

## New sound and sensor tools (started 2026-12-29, all with a Beta label)

Where to pick up: the full plan of each tool is in `parked/plans/`, test scripts in `parked/tests/` (both on the owner's computer only, not in git). Preview: `python3 -m http.server 8098 --bind 127.0.0.1` in this folder, then http://localhost:8098/<tool>/. The owner said on 2026-12-30 to publish all five as beta. The Beta label (`.beta`) comes off only when the owner says so.

- [ ] Sleep recorder (`sleep-recorder/`): all parts built and joined. A pretend five minute night with 9 recordings it had never heard: all 9 caught, 8 labelled right. On 265 unheard real recordings the sorting is right about 68% of the time (snoring 15 of 21; whispers, laughter and children poor), so give no accuracy figure on the page. The gasp note rarely shows wrongly but misses most real cases (in made-up nights, 9% flagged when half the restarts had a gasp, 32% when nine in ten did); the page says so. Sorting fitted only on CC0 and CC BY sounds, credits in `sleep-recorder/sound-credits.txt`. Best way to improve it: the owner's own nights with labels fixed by hand. Not tested on a phone
- [ ] Chirp messenger with business card (`chirp/`): page works in headless Chrome (all four kinds, card, damaged sound refused); sound code done (in simulated rooms every normal room worked; with a TV as loud as the beeps, 60% on the first play and 90% after a replay); idea if the TV test fails: a slower "noisy room" speed, `BEEP_SECONDS = 0.15`; listings done; "Test on this phone" button done on the Send tab, for the owner's first test. With a card link open, the Google tag must not load
- [ ] Shake meter with car mode (`shake-meter/`): page works in headless Chrome with a made-up sensor; 6 and 8 cylinder cars get a rough number up to 900 RPM with no listing line, and a few idle speeds are refused with a nearby one suggested; listings done. A phone test needs https
- [ ] Clap check, room echo (`clap-check/`): works in headless Chrome with made-up rooms (middle ring time usually within 3%), with a Record here button to the sound recorder; listings done. The noise and "too loud" limits are guesses: first try a quiet bedroom, then a bathroom; if quiet rooms are called noisy, change `TOO_NOISY` and `A_LITTLE` in `js/clapcheck/roomNoise.js`
- [ ] Sound speed gun, for fun only (`speed-gun/`): works in headless Chrome on made-up passes; gave no number (and so no wrong one) on 244 real recordings of ordinary cars; a gear change during the pass can fool it; listings done. Best first test: a friend's motorcycle at a steady legal speed on a quiet straight road, with "You know the real speed?"
- [ ] Bat ruler: not started (ask the owner for details)
- [ ] Knock stud finder (`stud-finder/`, 2026-12-30): three knocks at each mark along the wall, each mark compared with its neighbors. Tested only on made-up walls (351 of 377 studs found, every "likely" right, a wrong "maybe" now and then) and the knock picking on real door knocks (36 of 40 recordings). Coughs and footsteps can count as knocks. First real test: a drywall wall where a stud is already known. If real studs are missed, lower `LEAST` in `js/studfinder/findStuds.js`; if hollow wall gets marked, raise it. Tests in `parked/tests/stud/`

For these five tools (checked together on 2026-12-29):
- [x] Join and test the whole page, look at it at phone and desktop size
- [x] Home card, `sitemap.xml`, `llms.txt`, how-it-works, CLAUDE.md bullet, related links
- [x] Owner switch check on every page
- [x] Owner said yes (2026-12-30), committed and pushed
- [ ] Owner tests on a phone: a full night on an iPhone; chirp on one phone, two phones a foot apart, across the room with the TV on; shake meter at idle before and after a repair; speed gun against a known legal speed

Also: the sound recorder itself is live as a beta and still needs its own phone test (see its section).

## Online sound recorder (2026-12-29)

- [x] Brought in from ~/car-noise, restyled to the site, in Creators and first on the home page slides, with FAQ
- [x] Learns the visitor's sounds from hand fixes, and edits are heard while the beat plays
- [x] Opens like an app from the home screen and without internet after the first visit
- [x] "Turn it into" (2026-12-30, owner request): any beat, hum or whistle becomes drums only (real kit or 808), 808 drums and bass, guitar, piano, bass, whistle, synth, or the visitor's own sound; whistles are followed up to 4,500 Hz and become notes or drums (low kick, middle snare, high hat); throat kicks stay kicks; tongue clicks are their own drum (Click, a rimshot). Tested only with made-up sounds; tests in `parked/tests/turn/`
- [x] No more 10 second limit (2026-12-30, owner request): Record, then Stop whenever you like, in every mode; lyrics can still use a set number of bars. Takes over two and a half minutes are sorted in pieces (`js/soundrecorder/inPieces.js`)
- [x] "Keep one steady beat" (2026-12-30, owner: the beat kept changing): finds the part that repeats, lets the rounds vote, and plays every round the same at one tempo (`js/soundrecorder/steadyBeat.js`); the next take counts in at the last beat's tempo
- [x] "Teach it my sounds" (2026-12-30, owner request): six examples of each sound, kept in this browser; taught sounds are trusted further than the general rules (`TAUGHT_SOUND`), and it says which two sounds are too alike
- [x] Owner on the first version: "I don't even know how to teach it", "not picking up my voice", "doing what it wants" (2026-12-30). Now: a bar moves while it hears you and names the microphone (`micLevel.js`), and the page says so when nothing comes in or the microphone sends phone-call sound; teaching is pick one sound, make it three times, hear it back, keep or redo; the steady beat is used unasked only when it keeps the same sounds in the same order (`AS_MADE`, `sameOrder.js`), otherwise your own timing plays and the steady beat is a tick box; a new beat no longer comes out as the last instrument picked. Cause on the owner's device not known: no recording of their voice seen yet
- [ ] Tune the sorting on the owner's own recording (they can press Save sound and put the WAV in Downloads)
- [ ] The owner tries it with their own throat kicks, tongue clicks and whistles (published 2026-12-30 so they can test on a phone)
- [ ] Try it on a real iPhone and Android phone (mic, playback with the silent switch on, saving files)
- [ ] Try Safari and Firefox on a computer
- [ ] Open a saved MIDI file in GarageBand or FL Studio

## Sleep recorder (2026-12-29)

- [ ] Whole tool live: listens all night, keeps loud moments; morning report with score, timeline dots, loudest moment, all snoring, funniest sleep talk; four labels that learn; tags before bed (compared only after 3 scored nights with and 3 without, no cause claimed), streaks (nights in a row under 10 minutes of snoring, at least 3 hours heard), week view; last 7 nights kept, starred clips never deleted automatically; the one doctor note (snoring that stops and restarts with a gasp)
- [x] Page text, FAQ, search data, home page card, sitemap, llms.txt, how it works
- [x] Home screen app with its own icon, and one shared offline worker for both recorders
- [ ] Take off the Beta label once the owner says so (page heading, the line in the lead, home page card)
- [ ] First real test: a full night on an iPhone (Safari can pause a page after some hours), then on an Android phone
- [ ] Add it to an iPhone home screen, open once online, then record in airplane mode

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
