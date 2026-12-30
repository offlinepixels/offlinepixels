// Packs contact details small, for the sound and for the card's link, and makes the file phones save as a contact.
import { MAX_CONTENT } from './beeps.js';

const FIELDS = ['name', 'phone', 'email', 'company', 'site'];
// Common mail endings travel as one byte
const MAILS = ['@gmail.com', '@yahoo.com', '@icloud.com', '@hotmail.com', '@outlook.com'];

// An ordinary web address, with or without http:// in front (https:// is left out when packing)
const SITE = /^(http:\/\/)?[^\s/?#@:]+(\.[^\s/?#@:]+)+(:\d+)?([/?#]\S*)?$/i;

// Line breaks and invisible marks that can reorder text are dropped, so a card can only show what it says
const clean = value => (typeof value === 'string' ? value : '').replace(/[\p{Cc}\p{Zl}\p{Zp}\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/gu, ' ').replace(/\s+/g, ' ').trim();

// { name, phone, email, company, site } to one short text, or null when there is nothing in it,
// it is over 200 bytes, or the site is not a web address.
export function packContact(contact) {
  const c = Object.fromEntries(FIELDS.map(f => [f, clean(contact?.[f])]));
  const digits = c.phone.replace(/[\s().\-\/]/g, '');
  if (/^\+?\d+$/.test(digits)) c.phone = digits;
  const mail = MAILS.findIndex(end => c.email.toLowerCase().endsWith(end));
  if (mail >= 0) c.email = c.email.slice(0, -MAILS[mail].length) + String.fromCharCode(mail + 1);
  c.site = c.site.replace(/^https:\/\//i, '').replace(/^([^/]+)\/$/, '$1');
  const text = FIELDS.map(f => c[f]).join('\n').replace(/\n+$/, '');
  return unpackContact(text) ? text : null;
}

// The other way round. All five fields are always there, empty when unknown. Null for anything packContact would not make.
export function unpackContact(text) {
  if (typeof text !== 'string' || !text.trim() || new TextEncoder().encode(text).length > MAX_CONTENT) return null;
  const parts = text.split('\n');
  if (parts.length > FIELDS.length) return null;
  const c = Object.fromEntries(FIELDS.map((f, i) => [f, parts[i] ?? '']));
  c.email = c.email.replace(/[\x01-\x05]$/, code => MAILS[code.charCodeAt(0) - 1]);
  if (FIELDS.some(f => c[f] !== clean(c[f]))) return null;
  // A site is only ever an ordinary web address
  if (c.site) {
    if (!SITE.test(c.site)) return null;
    if (!/^http:\/\//i.test(c.site)) c.site = `https://${c.site}`;
    try { new URL(c.site); } catch { return null; }
  }
  return c;
}

// The card's link. The details sit after the #, which browsers never send to a server.
export function toLink(contact) {
  const text = packContact(contact);
  if (!text) return null;
  const raw = String.fromCharCode(...new TextEncoder().encode(text));
  return `/chirp/#c=${btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

export function fromHash(hash) {
  const code = /^#?c=([\w-]{1,300})$/.exec(typeof hash === 'string' ? hash : '')?.[1];
  if (!code) return null;
  try {
    const raw = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    return unpackContact(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(raw, ch => ch.charCodeAt(0))));
  } catch { return null; }
}

// The text of a contact file (vCard 3.0, which iPhone and Android both read).
export function toVcard(contact) {
  const safe = value => clean(value).replace(/([\\,;])/g, '\\$1');
  const name = safe(contact.name) || safe(contact.company) || safe(contact.email) || safe(contact.phone);
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:;${name};;;`, `FN:${name}`];
  if (contact.phone) lines.push(`TEL;TYPE=CELL:${safe(contact.phone)}`);
  if (contact.email) lines.push(`EMAIL:${safe(contact.email)}`);
  if (contact.company) lines.push(`ORG:${safe(contact.company)}`);
  if (contact.site) lines.push(`URL:${clean(contact.site)}`);
  return [...lines, 'END:VCARD', ''].join('\r\n');
}
