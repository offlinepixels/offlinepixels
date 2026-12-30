// An iPhone gives a home screen app its own storage, so the owner switch would be lost there. Added from the
// owner link, and without a manifest, the icon opens that same link again.
export function keepOwnerLink() {
  if ('standalone' in navigator && new URLSearchParams(location.search).has('owner-gradi-7429')) document.querySelector('link[rel=manifest]')?.remove();
}
