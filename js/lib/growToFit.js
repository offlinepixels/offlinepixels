// On small screens a text box grows with what is typed in it, so the page is the only thing that scrolls (no scroll box inside the page).
// Each tool passes the width where its own layout turns into one column.
export function growToFit(box, query = '(max-width: 880px)') {
  const small = matchMedia(query);
  const fit = () => {
    if (!small.matches) { box.style.height = ''; return; }
    box.style.height = 'auto';
    box.style.height = box.scrollHeight + 2 + 'px';
  };
  box.addEventListener('input', fit);
  box.addEventListener('focus', fit);
  small.addEventListener('change', fit);
  // A box made in code is not on the page yet: measure it once it is.
  requestAnimationFrame(fit);
  return fit;
}

// The same for a preview frame: on small screens it is as tall as the page inside it.
export function frameToFit(frame, query = '(max-width: 880px)') {
  if (!matchMedia(query).matches) { frame.style.height = ''; return; }
  const doc = frame.contentDocument;
  if (!doc?.documentElement) return;
  frame.style.height = '0px';
  frame.style.height = doc.documentElement.scrollHeight + 'px';
}
