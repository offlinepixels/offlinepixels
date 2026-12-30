// A word beside the number, so nobody has to know the scale.
import { LOWEST } from './shakeNumber.js';

export const shakeWord = number => number < LOWEST ? 'Still' : number < 10 ? 'Light' : number < 40 ? 'Medium' : 'Strong';
