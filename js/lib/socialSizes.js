// The social media sizes Magic resize makes, in one list so the page and any later tool (quote cards, before and after) share them.
// Checked against the 2026 guides from Sprout Social, Buffer and Hootsuite in December 2026. safe is the margin, as a share of
// width or height, that each app covers with its own buttons or crops away, so text stays clear of it: [top, right, bottom, left].
export const SOCIAL_SIZES = [
  { id: 'ig-square', name: 'Instagram square post', w: 1080, h: 1080, on: true },
  { id: 'portrait', name: 'Instagram and Facebook post, tall', w: 1080, h: 1350, on: true },
  { id: 'story', name: 'Story, Reels, Shorts, WhatsApp status', w: 1080, h: 1920, on: true, safe: [0.13, 0.06, 0.2, 0.06] },
  { id: 'yt-thumb', name: 'YouTube thumbnail', w: 1280, h: 720, on: true, safe: [0.06, 0.12, 0.12, 0.06] },
  { id: 'x-post', name: 'X post', w: 1600, h: 900, on: true },
  { id: 'li-post', name: 'LinkedIn post', w: 1200, h: 627, on: true },
  { id: 'pin', name: 'Pinterest pin', w: 1000, h: 1500, on: true },
  { id: 'fb-cover', name: 'Facebook cover (851 x 315, made at double size)', w: 1702, h: 630, safe: [0.1, 0.12, 0.1, 0.12] },
  { id: 'x-header', name: 'X header', w: 1500, h: 500, safe: [0.1, 0.06, 0.12, 0.3] },
  { id: 'yt-banner', name: 'YouTube channel banner', w: 2560, h: 1440, safe: [0.353, 0.198, 0.353, 0.198] },
];
