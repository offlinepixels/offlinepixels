// Common passport and visa photo sizes in millimeters, with the head height (chin to top of hair) each one asks for, so the page can draw guides. Rules change and vary by office: the page tells people to check the official rules.
export const PASSPORT_SIZES = [
  { id: 'us', name: 'United States passport or visa', w: 50.8, h: 50.8, head: [25, 35], label: '2 x 2 in' },
  { id: 'uk', name: 'United Kingdom passport', w: 35, h: 45, head: [29, 34] },
  { id: 'eu', name: 'Schengen visa and most EU passports', w: 35, h: 45, head: [32, 36] },
  { id: 'ca', name: 'Canada passport', w: 50, h: 70, head: [31, 36] },
  { id: 'au', name: 'Australia passport', w: 35, h: 45, head: [32, 36] },
  { id: 'in', name: 'India visa', w: 50.8, h: 50.8, head: [25, 35], label: '2 x 2 in' },
  { id: 'cn', name: 'China visa', w: 33, h: 48, head: [28, 33] },
  { id: 'other', name: 'Other countries (35 x 45 mm)', w: 35, h: 45, head: [32, 36] },
];
