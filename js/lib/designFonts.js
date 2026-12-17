// The fonts the design tools (Magic resize, Quote maker) offer: only fonts already on people's devices, so nothing is downloaded from anywhere.
export const DESIGN_FONTS = {
  sans: s => `800 ${s}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`,
  serif: s => `700 ${s}px Georgia, "Times New Roman", serif`,
  poster: s => `900 ${s}px Impact, "Arial Black", "Helvetica Neue", Arial, sans-serif`,
  type: s => `700 ${s}px ui-monospace, Menlo, Consolas, "Courier New", monospace`,
  script: s => `italic 600 ${s}px "Snell Roundhand", "Segoe Script", "Brush Script MT", "Apple Chancery", cursive`,
};
