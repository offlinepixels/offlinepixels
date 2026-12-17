// Says so when a page is open inside another app's built-in browser (VS Code, Instagram, Facebook, TikTok, and the like): those often cannot save downloads or play common video and sound formats, so tools seem to do nothing.
export function warnInAppBrowser() {
  const ua = navigator.userAgent;
  const app = /\bElectron\/|\bCode\/\d/.test(ua) ? 'a code editor' : /Instagram/.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook' : /musical_ly|TikTok|BytedanceWebview/i.test(ua) ? 'TikTok' : /Snapchat/.test(ua) ? 'Snapchat' : /\bLine\//.test(ua) ? 'LINE' : '';
  if (!app) return;
  const note = Object.assign(document.createElement('p'), { className: 'inappnote', textContent: `This page is open inside ${app}'s built-in browser, which may not save downloads or play some videos and sounds. For everything to work, open it in Chrome, Safari, Edge, or Firefox.` });
  (document.querySelector('.head') || document.querySelector('main'))?.append(note);
}
