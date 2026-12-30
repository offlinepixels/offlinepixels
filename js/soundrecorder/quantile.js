// The value a given share of the way up a sorted list; 0.5 is the middle one.
export const quantile = (values, q) => Float64Array.from(values).sort()[Math.floor(q * (values.length - 1))];
