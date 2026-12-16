// The free fonts the watermark can use, served from this site (js/vendor/fonts) and added to the page only when someone opens the font list.
const FONTS = [
  ['System', '', 'Plain', false, '400'],
  ['Montserrat', 'montserrat', 'Modern', true, '400 800'],
  ['Roboto', 'roboto', 'Clean', true, '400 800'],
  ['Oswald', 'oswald', 'Tall', false, '400 700'],
  ['Bebas Neue', 'bebas-neue', 'Capitals', false, '400'],
  ['Anton', 'anton', 'Heavy', false, '400'],
  ['Playfair Display', 'playfair-display', 'Elegant', true, '400 800'],
  ['Merriweather', 'merriweather', 'Book', true, '400 800'],
  ['Abril Fatface', 'abril-fatface', 'Magazine', false, '400'],
  ['Cinzel', 'cinzel', 'Classic capitals', false, '400 800'],
  ['Lobster', 'lobster', 'Bold script', false, '400'],
  ['Pacifico', 'pacifico', 'Surf', false, '400'],
  ['Dancing Script', 'dancing-script', 'Handwriting', false, '400 700'],
  ['Great Vibes', 'great-vibes', 'Signature', false, '400'],
  ['Caveat', 'caveat', 'Marker pen', false, '400 700'],
  ['Permanent Marker', 'permanent-marker', 'Felt tip', false, '400'],
  ['Roboto Mono', 'roboto-mono', 'Typewriter', true, '400 700'],
];
export const watermarkFonts = FONTS.map(([name, file, look, italic, weight]) => ({ name, file, look, italic, weight }));

let added = false;
// Adds every font face once with its real weights, so the browser fakes bold or italic only where the font has none (a file is fetched only when it is drawn with), and returns the CSS family for a font name.
export function fontFamily(name) {
  if (!added) {
    added = true;
    for (const f of watermarkFonts) if (f.file) {
      document.fonts.add(new FontFace(f.name, `url(/js/vendor/fonts/${f.file}.woff2)`, { weight: f.weight }));
      if (f.italic) document.fonts.add(new FontFace(f.name, `url(/js/vendor/fonts/${f.file}-italic.woff2)`, { style: 'italic', weight: f.weight }));
    }
  }
  return name && name !== 'System' ? `"${name}", system-ui, sans-serif` : 'system-ui, sans-serif';
}
// The canvas font string for a watermark; wait for it with document.fonts.load before drawing.
export const fontString = ({ font, bold = true, italic = false }, size) => `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${fontFamily(font)}`;
