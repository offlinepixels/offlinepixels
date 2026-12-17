// Upload rules that exam and job forms commonly set for a photo or a signature: pixel size (or none, to keep the shape) and a file size range in KB. Rules change per notice, so the page says to check the official one.
export const FORM_PRESETS = [
  { id: 'bank-photo', kind: 'photo', name: 'Bank exams (IBPS style): 200 x 230 px, 20 to 50 KB', w: 200, h: 230, min: 20, max: 50 },
  { id: 'photo-20-50', kind: 'photo', name: 'Any shape, 20 to 50 KB', min: 20, max: 50 },
  { id: 'upsc-photo', kind: 'photo', name: 'UPSC style: 20 to 200 KB', min: 20, max: 200 },
  { id: 'photo-100', kind: 'photo', name: 'Any shape, under 100 KB', min: 0, max: 100 },
  { id: 'bank-sign', kind: 'sign', name: 'Bank exams (IBPS style): 140 x 60 px, 10 to 20 KB', w: 140, h: 60, min: 10, max: 20 },
  { id: 'ssc-sign', kind: 'sign', name: 'SSC style: 10 to 20 KB', min: 10, max: 20 },
  { id: 'upsc-sign', kind: 'sign', name: 'UPSC style: 20 to 100 KB', min: 20, max: 100 },
];
