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
- [ ] Once the domain is known: canonical links, `og:url`, BreadcrumbList JSON-LD, `sitemap.xml`, Sitemap line in `robots.txt`, full URLs in `llms.txt`
- [ ] Social share image (`og:image`, 1200 x 630)
- [ ] Submit the sitemap in Google Search Console and Bing Webmaster Tools
- [ ] Test every tool on mobile Safari and Chrome (Safari cannot save WebP: confirm the error message shows)
