// Makes every <button data-copy="id"> copy the text of the element with that id.
export function wireCopyButtons() {
  for (const btn of document.querySelectorAll('button[data-copy]')) {
    btn.addEventListener('click', async () => {
      await navigator.clipboard.writeText(document.getElementById(btn.dataset.copy).value);
      btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
    });
  }
}
