// Asks a yes or no question in the site's own box instead of the browser's plain alert, and resolves true only when the visitor confirms.
export function askConfirm(question, { detail = '', yes = 'Delete', no = 'Cancel', danger = true } = {}) {
  return new Promise(done => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    d.setAttribute('aria-labelledby', 'askq');
    d.innerHTML = '<p id="askq" class="askq"></p><p class="askd"></p><div class="askbtns"><button type="button" class="askno"></button><button type="button" class="askyes"></button></div>';
    d.querySelector('.askq').textContent = question;
    const det = d.querySelector('.askd'); if (detail) det.textContent = detail; else det.remove();
    const y = d.querySelector('.askyes'), n = d.querySelector('.askno');
    y.textContent = yes; n.textContent = no; y.classList.toggle('danger', danger);
    let answer = false;
    y.onclick = () => { answer = true; d.close(); };
    n.onclick = () => d.close();
    d.addEventListener('click', e => { if (e.target === d) d.close(); }); // a tap outside the box means no
    d.addEventListener('close', () => { d.remove(); done(answer); });
    document.body.append(d);
    d.showModal(); n.focus(); // the safe answer has focus, so Enter does not delete by accident
  });
}
