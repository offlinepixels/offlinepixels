// Writes the text files that go with a favicon set: the web app manifest, the Windows tile settings, and the HTML for the page head.
export function faviconFiles({ name, short, color, bg }) {
  const json = s => JSON.stringify(s);
  const icon = (s, extra = '') => `    { "src": "/android-icon-${s}x${s}.png", "sizes": "${s}x${s}", "type": "image/png"${extra} }`;
  const manifest = `{
  "name": ${json(name)},
  "short_name": ${json(short)},
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "${bg}",
  "theme_color": "${color}",
  "icons": [
${[36, 48, 72, 96, 144, 192].map(s => icon(s)).join(',\n')},
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
`;
  const browserconfig = `<?xml version="1.0" encoding="utf-8"?>
<browserconfig><msapplication><tile><square70x70logo src="/ms-icon-70x70.png"/><square150x150logo src="/ms-icon-150x150.png"/><square310x310logo src="/ms-icon-310x310.png"/><TileColor>${bg}</TileColor></tile></msapplication></browserconfig>
`;
  const head = [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    ...[16, 32, 96].map(s => `<link rel="icon" type="image/png" sizes="${s}x${s}" href="/favicon-${s}x${s}.png">`),
    '<link rel="icon" type="image/png" sizes="192x192" href="/android-icon-192x192.png">',
    ...[57, 60, 72, 76, 114, 120, 144, 152, 180].map(s => `<link rel="apple-touch-icon" sizes="${s}x${s}" href="/apple-icon-${s}x${s}.png">`),
    '<link rel="manifest" href="/manifest.json">',
    `<meta name="msapplication-TileColor" content="${bg}">`,
    '<meta name="msapplication-TileImage" content="/ms-icon-144x144.png">',
    '<meta name="msapplication-config" content="/browserconfig.xml">',
    `<meta name="theme-color" content="${color}">`
  ].join('\n');
  return { manifest, browserconfig, head };
}
