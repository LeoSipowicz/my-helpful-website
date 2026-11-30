const fileInput = document.getElementById('file-input');
const palette = document.getElementById('palette');
const resultsSection = document.getElementById('results-section');
const paletteNote = document.getElementById('palette-note');
const copyFeedback = document.getElementById('copy-feedback');

let imgObjectUrl = null;

fileInput.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  if (imgObjectUrl) {
    URL.revokeObjectURL(imgObjectUrl);
    imgObjectUrl = null;
  }
  hideNote();
  const img = new Image();
  img.onload = () => {
    const colors = extractPalette(img, 8);
    palette.innerHTML = '';
    if (colors.length) {
      renderPalette(colors);
    } else {
      showNote('No visible colors found. The image may be fully transparent.');
    }
    resultsSection.style.display = '';
    if (imgObjectUrl) {
      URL.revokeObjectURL(imgObjectUrl);
      imgObjectUrl = null;
    }
  };
  img.onerror = () => {
    palette.innerHTML = '';
    showNote('Could not read that file. Please choose an image file.');
    resultsSection.style.display = '';
    if (imgObjectUrl) {
      URL.revokeObjectURL(imgObjectUrl);
      imgObjectUrl = null;
    }
  };
  imgObjectUrl = URL.createObjectURL(file);
  img.src = imgObjectUrl;
});

function showNote(message) {
  paletteNote.textContent = message;
  paletteNote.style.display = 'block';
}

function hideNote() {
  paletteNote.textContent = '';
  paletteNote.style.display = 'none';
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function extractPalette(img, count) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const maxSize = 240;
  const scale = Math.min(maxSize / img.naturalWidth, maxSize / img.naturalHeight, 1);
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let imageData;
  try {
    imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch (err) {
    return [];
  }
  const data = imageData.data;

  const buckets = new Map();
  let sampled = 0;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 16) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { r: 0, g: 0, b: 0, weight: 0 };
      buckets.set(key, bucket);
    }
    const weight = alpha / 255;
    bucket.r += r * weight;
    bucket.g += g * weight;
    bucket.b += b * weight;
    bucket.weight += weight;
    sampled += weight;
  }

  if (!buckets.size || sampled === 0) return [];

  return Array.from(buckets.values())
    .map(bucket => {
      const r = Math.round(bucket.r / bucket.weight);
      const g = Math.round(bucket.g / bucket.weight);
      const b = Math.round(bucket.b / bucket.weight);
      return { r, g, b, hex: rgbToHex(r, g, b), share: bucket.weight / sampled };
    })
    .sort((a, b) => b.share - a.share)
    .slice(0, count);
}

function renderPalette(colors) {
  palette.innerHTML = '';
  colors.forEach(c => {
    const percent = Math.round(c.share * 100);
    const swatch = document.createElement('div');
    swatch.className = 'palette-swatch';
    swatch.style.background = c.hex;
    swatch.innerHTML = `<span class="palette-labels"><span class="palette-hex">${c.hex}</span><span class="palette-rgb">rgb(${c.r}, ${c.g}, ${c.b})</span><span class="palette-share">${percent}%</span></span>`;
    swatch.title = `Copy ${c.hex} (${percent}% of the image)`;
    swatch.addEventListener('click', () => {
      const textToCopy = `${c.hex} (rgb: ${c.r}, ${c.g}, ${c.b})`;
      navigator.clipboard.writeText(textToCopy).then(() => {
        copyFeedback.textContent = `Copied ${c.hex}`;
        copyFeedback.style.display = '';
        setTimeout(() => { copyFeedback.style.display = 'none'; }, 2000);
      }).catch(() => {});
    });
    palette.appendChild(swatch);
  });
}
