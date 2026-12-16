// Lists every icon file a full favicon set holds, grouped by where it shows up, with its size and which background it uses.
export function faviconSet() {
  const g = (group, list) => list.map(([name, size, kind = 'icon']) => ({ group, name, size, kind }));
  return [
    ...g('Browser tabs', [['favicon-16x16.png', 16], ['favicon-32x32.png', 32], ['favicon-96x96.png', 96]]),
    ...g('Android and installed app', [36, 48, 72, 96, 144, 192].map(s => [`android-icon-${s}x${s}.png`, s]).concat([['icon-512.png', 512], ['icon-maskable-512.png', 512, 'maskable']])),
    ...g('iPhone and iPad', [57, 60, 72, 76, 114, 120, 144, 152, 180].map(s => [`apple-icon-${s}x${s}.png`, s, 'apple']).concat([['apple-touch-icon.png', 180, 'apple'], ['apple-icon.png', 192, 'apple'], ['apple-icon-precomposed.png', 192, 'apple']])),
    ...g('Windows tiles', [70, 144, 150, 310].map(s => [`ms-icon-${s}x${s}.png`, s]))
  ];
}
