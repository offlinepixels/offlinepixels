# Vendored libraries

Copied from npm (checksums verified against the registry) so the site never depends on a CDN.

| Library | Version | License | Used by |
|---|---|---|---|
| pdf-lib | 1.17.1 | MIT | merge, split, rotate PDF, images to PDF |
| @cantoo/pdf-lib (as `pdf-lib-crypt.esm.min.js`) | 2.11.1 | MIT | protect and unlock PDF: a maintained pdf-lib fork that can encrypt (AES-256) and open password protected PDFs; loaded only on that page, the other PDF tools keep pdf-lib 1.17.1 |
| tesseract.js + tesseract.js-core + @tesseract.js-data/eng (in `tesseract/`) | 7.0.0, 7.0.0, 1.0.0 (eng best_int) | Apache-2.0 (data MIT) | image to text: the LSTM engine builds only (plain, SIMD, relaxed SIMD; the worker picks one), loaded only when a picture is read |
| pdfjs (pdfjs-dist) | 6.5.438 | Apache-2.0 | PDF to images |
| fflate | 0.8.4 | MIT | ZIP tools, download all as ZIP |
| heic-to | 1.6.7 | LGPL-3.0 (libheif 1.23.7) | HEIC photos in every image tool, `heic-to.js` is the `dist/csp` build (no eval). Safari decodes HEIC natively and skips it. Patched: an extra `heicImage(blob, index)` export decodes any top-level image and reports `count` and `primary` (search the file for `__heicImage` and `self.__count`); redo the patch when updating |
| gifenc | 1.0.3 | MIT | convert image: GIF output, animated GIF |
| omggif | 1.0.10 | MIT (license in the file header) | convert image: reading GIF frames |
| UTIF.js (utif) | 3.1.0 | MIT | convert image: TIFF in and out (uses fflate for zlib) |
| imagetracerjs | 1.2.6 | Unlicense (public domain) | convert image: SVG tracing |
| @jsquash/avif | 2.1.1 | Apache-2.0 (libavif, BSD-2-Clause) | convert image: AVIF output, `avif/avif_enc.js` and `avif/avif_enc.wasm` (single-thread build) |
| qrcode-generator | 2.0.4 | MIT (license in the file header) | send to another device: draws the QR codes, `qrcode.mjs` |
| jsQR (jsqr) | 1.4.0 | Apache-2.0 | send to another device: reads QR codes with the camera where the browser has no BarcodeDetector, `jsQR.js` |
| mediabunny | 1.66.8 | MPL-2.0 | compress video and the other video tools: reads MP4, MOV, WebM, MKV and writes MP4 or WebM with the browser's own encoder (WebCodecs). `mediabunny.min.mjs`, loaded only on video pages |
| @mediabunny/mp3-encoder | 1.66.8 | MPL-2.0 | MP3 output for the video tools. Patched: its `from"mediabunny"` import points to `./mediabunny.min.mjs` (no build step); redo when updating |
| ffmpeg.wasm (@ffmpeg/ffmpeg 0.12.15, @ffmpeg/core 0.12.10) | MIT (wrapper), GPL-2.0-or-later (core: FFmpeg with x264, LAME, libvpx, Opus; source at github.com/ffmpegwasm/ffmpeg.wasm) | the second video engine: only when the browser's own tools cannot do a job (AVI, WMV, FLV and other file kinds, codecs the browser cannot read, browsers without WebCodecs). `ffmpeg/` holds the ESM wrapper files and `ffmpeg-core.js` plus `ffmpeg-core.wasm` (single-thread build, 31 MB, about 10 MB gzipped on the wire, so it needs no special server headers). Downloaded only after the visitor presses "Try the full video engine" (`js/lib/openFfmpeg.js`) |
| Atkinson Hyperlegible (Braille Institute, 2020) | SIL Open Font License 1.1 (`atkinson.LICENSE`) | the easy to read font inside the script writer's teleprompter and brief exports. `atkinson.js` holds it as base64 so the exported page works on its own, offline. It is never loaded as a web font by the site's pages |
| marked 12.0.0 | MIT (notice at the top of `marked.min.js`) | turns Markdown into HTML in the newsletter maker. Loaded as a plain script on that page only |
| Fonts (Google Fonts, latin subset woff2) | fetched 2026-12-16 | SIL OFL 1.1 (`fonts/OFL.txt`), Permanent Marker Apache-2.0 | watermark image: text fonts. Montserrat, Roboto, Roboto Mono, Playfair Display, Merriweather, Oswald, Bebas Neue, Anton, Abril Fatface, Cinzel, Lobster, Pacifico, Dancing Script, Great Vibes, Caveat, Permanent Marker. Loaded only when the font drawer opens (`js/lib/watermarkFonts.js`) |

pdfjs: only build/pdf.min.mjs, build/pdf.worker.min.mjs, cmaps, standard_fonts, iccs and the image decoder wasm files are kept. The QuickJS form scripting engine is left out because pages are only rendered.

Only the files the site loads are kept. The AVIF, GIF, TIFF, and SVG tracing code is loaded only when that format is used.
BMP output, animated WebP output, and PSD reading are written in `js/lib/` (no library).
