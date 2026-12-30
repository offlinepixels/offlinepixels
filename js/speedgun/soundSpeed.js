// How fast sound travels in air of a given warmth (Celsius), in meters per second. Without one, a mild day is assumed.
export const soundSpeed = celsius => 331.3 * Math.sqrt(1 + (Number.isFinite(celsius) ? celsius : 18) / 273.15);
