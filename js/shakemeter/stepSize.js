// Some browsers round every reading (Chrome to 0.1) to protect privacy. Finds that step, or 0 when readings are fine grained.
const STEPS = [0.1, 0.05, 0.01];

export function stepSize(axes) {
  const values = axes.flat();
  return STEPS.find(step => values.every(v => Math.abs(v / step - Math.round(v / step)) < 1e-3)) || 0;
}
