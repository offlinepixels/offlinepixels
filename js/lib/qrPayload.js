// Why: writes what a person fills in (a link, Wi-Fi details, a contact, an email) in the exact text formats phone cameras understand, so scanning it joins the network or saves the contact.
const esc = s => String(s).replace(/([\;,:"])/g, '\\$1');

export function qrPayload(kind, f) {
  const t = k => (f[k] || '').trim();
  switch (kind) {
    case 'wifi': return `WIFI:T:${t('security') || 'WPA'};S:${esc(t('ssid'))};${t('security') === 'nopass' ? '' : `P:${esc(t('password'))};`}${f.hidden ? 'H:true;' : ''};`;
    case 'contact': {
      const [first, ...rest] = t('name').split(/\s+/), last = rest.join(' ');
      return ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(last)};${esc(first || '')};;;`, `FN:${esc(t('name'))}`,
        t('org') && `ORG:${esc(t('org'))}`, t('title') && `TITLE:${esc(t('title'))}`, t('phone') && `TEL;TYPE=CELL:${t('phone')}`,
        t('email') && `EMAIL:${t('email')}`, t('web') && `URL:${t('web')}`, 'END:VCARD'].filter(Boolean).join('\n');
    }
    case 'email': {
      const q = [t('subject') && `subject=${encodeURIComponent(t('subject'))}`, t('body') && `body=${encodeURIComponent(t('body'))}`].filter(Boolean).join('&');
      return `mailto:${t('to')}${q ? `?${q}` : ''}`;
    }
    case 'phone': return `tel:${t('number').replace(/[^\d+]/g, '')}`;
    case 'sms': return `SMSTO:${t('number').replace(/[^\d+]/g, '')}:${t('message')}`;
    case 'link': {
      const u = t('text');
      // A web address typed without https:// still opens as a link.
      return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(u) && !/\s/.test(u) ? `https://${u}` : u;
    }
    default: return f.text || '';
  }
}
