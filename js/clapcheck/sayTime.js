// A ring time as people read it, with no more digits than the check can stand behind.
export const sayTime = time => time < 0.12 ? 'under 0.12 seconds' : `${time < 1 ? time.toFixed(2) : time.toFixed(1)} seconds`;
