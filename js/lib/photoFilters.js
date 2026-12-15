// Why: the one-tap looks of the photo filters tool, each a short list of color steps (the same ones CSS filters use), so new looks are one line.
export function photoFilters() {
  return [
    { key: 'original', label: 'Original', steps: [] },
    { key: 'bw', label: 'Black and white', steps: [['grayscale', 1]] },
    { key: 'noir', label: 'Noir', steps: [['grayscale', 1], ['contrast', 1.5], ['brightness', 0.92]] },
    { key: 'sepia', label: 'Sepia', steps: [['sepia', 1]] },
    { key: 'vintage', label: 'Vintage', steps: [['sepia', 0.5], ['saturate', 0.85], ['contrast', 0.88], ['brightness', 1.06], ['tint', [1.05, 1, 0.9]]] },
    { key: 'warm', label: 'Warm', steps: [['tint', [1.08, 1.02, 0.88]], ['saturate', 1.15]] },
    { key: 'cool', label: 'Cool', steps: [['tint', [0.9, 1, 1.1]], ['saturate', 1.05]] },
    { key: 'vivid', label: 'Vivid', steps: [['saturate', 1.6], ['contrast', 1.1]] },
    { key: 'fade', label: 'Fade', steps: [['contrast', 0.75], ['brightness', 1.1], ['saturate', 0.75]] },
    { key: 'dramatic', label: 'Dramatic', steps: [['contrast', 1.45], ['saturate', 1.25], ['brightness', 0.94]] },
    { key: 'invert', label: 'Invert', steps: [['invert', 1]] },
  ];
}
