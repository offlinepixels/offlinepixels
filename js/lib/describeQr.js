// Why: says in plain words what a scanned QR code holds (a web address, a Wi-Fi network and its password, a contact, an email), as label and value rows, so nothing is opened without the person seeing it first.
const unesc = s => s.replace(/\\(.)/g, '$1');

export function describeQr(text) {
  if (/^WIFI:/i.test(text)) {
    const get = k => { const m = text.match(new RegExp(`[:;]${k}:((?:\\\\.|[^;])*)`, 'i')); return m ? unesc(m[1]) : ''; };
    return { kind: 'Wi-Fi network', rows: [['Network', get('S')], ['Password', get('P') || '(none)'], ['Security', get('T') || 'none']] };
  }
  if (/^BEGIN:VCARD/i.test(text) || /^MECARD:/i.test(text)) {
    const rows = [];
    for (const line of text.split(/\r?\n|;(?=[A-Z]+:)/)) {
      const m = line.match(/^(FN|N|ORG|TITLE|TEL[^:]*|EMAIL[^:]*|URL|ADR[^:]*):(.*)$/i);
      // N: lists the last name first; the full name (FN:) reads better when the card has one.
      if (m && /^N$/i.test(m[1]) && /(^|\n)FN:/i.test(text)) continue;
      if (m && m[2].replace(/;/g, '').trim()) rows.push([{ FN: 'Name', N: 'Name', ORG: 'Company', TITLE: 'Job title', URL: 'Website' }[m[1].toUpperCase()] || (/^TEL/i.test(m[1]) ? 'Phone' : /^EMAIL/i.test(m[1]) ? 'Email' : 'Address'), unesc(m[2].replace(/;+/g, ' ').trim())]);
    }
    return { kind: 'Contact', rows };
  }
  if (/^mailto:/i.test(text)) { const u = new URL(text); return { kind: 'Email', rows: [['To', decodeURIComponent(u.pathname)], ['Subject', u.searchParams.get('subject') || ''], ['Message', u.searchParams.get('body') || '']].filter(r => r[1]) }; }
  if (/^tel:/i.test(text)) return { kind: 'Phone number', rows: [['Number', text.slice(4)]] };
  if (/^SMSTO:/i.test(text)) { const [, n, ...m] = text.split(':'); return { kind: 'Text message', rows: [['To', n], ['Message', m.join(':')]] }; }
  if (/^https?:\/\/\S+$/i.test(text)) { const u = new URL(text); return { kind: 'Web address', link: u.href, rows: [['Site', u.hostname], ['Address', u.href]] }; }
  return { kind: 'Text', rows: [['Text', text]] };
}
