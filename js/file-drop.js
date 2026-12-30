document.addEventListener('DOMContentLoaded', () => {
  const inputs = document.querySelectorAll('input[type="file"]');
  if (inputs.length !== 1) return;
  const input = inputs[0];
  const zone = input.closest('#upload, #file-section') || input.parentElement;
  if (!zone) return;

  const isImage = (input.accept || '').indexOf('image') !== -1;
  const defaultHint = isImage ? 'or drag and drop an image here' : 'or drag and drop a file here';

  const hint = document.createElement('p');
  hint.className = 'drop-hint';
  hint.id = 'drop-hint';
  hint.textContent = defaultHint;
  input.insertAdjacentElement('afterend', hint);
  input.setAttribute('aria-describedby', hint.id);
  zone.classList.add('drop-zone');

  function hasFiles(e) {
    const dt = e.dataTransfer;
    if (!dt) return false;
    if (dt.types && Array.from(dt.types).indexOf('Files') !== -1) return true;
    return !!(dt.files && dt.files.length);
  }

  function loadFile(file) {
    if (!file) return;
    if (isImage && file.type && file.type.indexOf('image/') !== 0) {
      hint.textContent = 'That file is not an image. Drop an image file.';
      return;
    }
    hint.textContent = defaultHint;
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
    } catch (err) {
      try {
        input.files = [file];
      } catch (err2) {
        return;
      }
    }
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  let depth = 0;

  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth++;
    zone.classList.add('drop-active');
  });

  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });

  window.addEventListener('dragleave', () => {
    if (depth === 0) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) zone.classList.remove('drop-active');
  });

  window.addEventListener('drop', (e) => {
    depth = 0;
    zone.classList.remove('drop-active');
    if (!hasFiles(e)) return;
    e.preventDefault();
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadFile(file);
  });

  zone.addEventListener('click', (e) => {
    if (e.target === input) return;
    if (e.target.closest('a, button, input, label')) return;
    input.click();
  });
});
