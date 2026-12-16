// The crop shapes offered as tiles, one per shape, each listing the places that use it, so the same size never shows up twice.
export const cropPresets = [
  { ratio: '', name: 'Free', uses: 'Any shape you drag' },
  { ratio: '1/1', shape: 'circle', name: 'Circle', uses: 'Profile pictures: YouTube, Instagram, TikTok, Facebook, X, LinkedIn, Reddit, Discord, WhatsApp' },
  { ratio: '1/1', name: '1:1 square', uses: 'Instagram post, Etsy shop icon, Facebook post' },
  { ratio: '4/5', name: '4:5', uses: 'Instagram portrait post, Facebook post' },
  { ratio: '9/16', name: '9:16', uses: 'Instagram Story and Reel, TikTok, YouTube Shorts' },
  { ratio: '16/9', name: '16:9', uses: 'YouTube thumbnail and banner, X post, widescreen' },
  { ratio: '4/3', name: '4:3', uses: 'Etsy listing photo, Reddit post, older screens' },
  { ratio: '3/2', name: '3:2', uses: 'Camera photos, 6x4 prints' },
  { ratio: '2/3', name: '2:3', uses: 'Pinterest pin, posters' },
  { ratio: '191/100', name: '1.91:1', uses: 'Facebook and LinkedIn link or ad image' },
  { ratio: '851/315', name: '2.7:1', uses: 'Facebook cover photo' },
  { ratio: '3/1', name: '3:1', uses: 'X header' },
  { ratio: '4/1', name: '4:1', uses: 'LinkedIn banner, Etsy shop banner' },
  { ratio: '5/1', name: '5:1', uses: 'Reddit community banner' },
];
