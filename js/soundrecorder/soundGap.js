// How different two sound prints are, as an average in decibels. 0 is the same sound.
export const soundGap = (a, b) => Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / a.length);
