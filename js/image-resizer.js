const fileInput = document.getElementById('file-input');
const controlsSection = document.getElementById('controls-section');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const widthInput = document.getElementById('width-input');
const heightInput = document.getElementById('height-input');
const lockAspect = document.getElementById('lock-aspect');
const downloadBtn = document.getElementById('download-btn');
const startOverBtn = document.getElementById('start-over-btn');
const originalInfo = document.getElementById('original-info');
const formatSelect = document.getElementById('format-select');
const qualityGroup = document.getElementById('quality-group');
const qualityRange = document.getElementById('quality-range');
const qualityValue = document.getElementById('quality-value');
const formatNote = document.getElementById('format-note');
const resultInfo = document.getElementById('result-info');
const scaleButtons = document.querySelectorAll('.scale-btn[data-scale]');
const presetButtons = document.querySelectorAll('.scale-btn[data-width]');
const cropFill = document.getElementById('crop-fill');

const FORMATS = {
  png: { mime: 'image/png', label: 'PNG', fillWhite: false },
  jpeg: { mime: 'image/jpeg', label: 'JPEG', fillWhite: true },
  webp: { mime: 'image/webp', label: 'WebP', fillWhite: false }
};

const MAX_DIMENSION = 16384;
const MAX_PIXELS = 60000000;

let originalImage = null;
let imgObjectUrl = null;
let outputBlob = null;
let outputUrl = null;
let outputExt = 'png';
let outputToken = 0;
let buildTimer = null;

function currentFormat() {
  return FORMATS[formatSelect.value] || FORMATS.png;
}

function isLossyFormat() {
  return formatSelect.value === 'jpeg' || formatSelect.value === 'webp';
}

function syncFormatControls() {
  qualityGroup.style.display = isLossyFormat() ? '' : 'none';
  formatNote.style.display = formatSelect.value === 'jpeg' ? '' : 'none';
}

function updateQualityLabel() {
  qualityValue.textContent = qualityRange.value + '%';
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(2) + ' MB';
}

function extensionFromType(type) {
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/webp') return 'webp';
  return 'png';
}

function releaseOutput() {
  if (outputUrl) {
    URL.revokeObjectURL(outputUrl);
    outputUrl = null;
  }
  outputBlob = null;
}

function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(',');
  const mime = parts[0].match(/:(.*?);/)[1];
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function getTarget() {
  const w = parseInt(widthInput.value, 10);
  const h = parseInt(heightInput.value, 10);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) {
    return { error: 'Enter a width and height of at least 1 px.' };
  }
  if (w > MAX_DIMENSION || h > MAX_DIMENSION) {
    return { error: 'Maximum ' + MAX_DIMENSION + ' px per side.' };
  }
  if (w * h > MAX_PIXELS) {
    return { error: 'That size is too large for the browser. Try smaller dimensions.' };
  }
  return { w: w, h: h };
}

function getSourceRect(target) {
  const sw = originalImage.naturalWidth;
  const sh = originalImage.naturalHeight;
  if (!cropFill || !cropFill.checked) {
    return { x: 0, y: 0, w: sw, h: sh };
  }
  const sourceAspect = sw / sh;
  const targetAspect = target.w / target.h;
  if (sourceAspect > targetAspect) {
    const w = sh * targetAspect;
    return { x: (sw - w) / 2, y: 0, w: w, h: sh };
  }
  const h = sw / targetAspect;
  return { x: 0, y: (sh - h) / 2, w: sw, h: h };
}

function renderPreview(target) {
  if (!originalImage) return;
  const limit = 1400;
  const scale = Math.min(1, limit / Math.max(target.w, target.h));
  const pw = Math.max(1, Math.round(target.w * scale));
  const ph = Math.max(1, Math.round(target.h * scale));

  canvas.width = pw;
  canvas.height = ph;

  const fmt = currentFormat();
  const src = getSourceRect(target);
  ctx.clearRect(0, 0, pw, ph);
  if (fmt.fillWhite) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pw, ph);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(originalImage, src.x, src.y, src.w, src.h, 0, 0, pw, ph);
}

function buildOutput() {
  const target = getTarget();
  if (target.error) {
    releaseOutput();
    downloadBtn.disabled = true;
    resultInfo.textContent = target.error;
    return;
  }
  if (!originalImage) return;

  const fmt = currentFormat();
  const token = ++outputToken;

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = target.w;
  exportCanvas.height = target.h;
  const ectx = exportCanvas.getContext('2d');

  if (fmt.fillWhite) {
    ectx.fillStyle = '#ffffff';
    ectx.fillRect(0, 0, target.w, target.h);
  }
  ectx.imageSmoothingEnabled = true;
  ectx.imageSmoothingQuality = 'high';

  try {
    const src = getSourceRect(target);
    ectx.drawImage(originalImage, src.x, src.y, src.w, src.h, 0, 0, target.w, target.h);
  } catch (err) {
    releaseOutput();
    downloadBtn.disabled = true;
    resultInfo.textContent = 'Could not resize to these dimensions. Try smaller values.';
    return;
  }

  const quality = isLossyFormat() ? parseInt(qualityRange.value, 10) / 100 : undefined;
  resultInfo.textContent = target.w + ' \u00d7 ' + target.h + ' px \u00b7 ' + fmt.label + ' \u00b7 preparing';
  downloadBtn.disabled = true;

  function finish(blob) {
    if (token !== outputToken) return;
    releaseOutput();
    if (!blob) {
      resultInfo.textContent = target.w + ' \u00d7 ' + target.h + ' px \u00b7 ' + fmt.label + ' \u00b7 download unavailable';
      return;
    }
    outputBlob = blob;
    outputUrl = URL.createObjectURL(blob);
    outputExt = extensionFromType(blob.type);
    const actual = blob.type === 'image/jpeg' ? 'JPEG' : blob.type === 'image/webp' ? 'WebP' : 'PNG';
    resultInfo.textContent = target.w + ' \u00d7 ' + target.h + ' px \u00b7 ' + actual + ' \u00b7 ' + formatSize(blob.size);
    downloadBtn.disabled = false;
  }

  if (exportCanvas.toBlob) {
    exportCanvas.toBlob(finish, fmt.mime, quality);
  } else {
    try {
      finish(dataUrlToBlob(exportCanvas.toDataURL(fmt.mime, quality)));
    } catch (err) {
      finish(null);
    }
  }
}

function refresh(immediate) {
  const target = getTarget();
  if (!target.error) renderPreview(target);
  clearTimeout(buildTimer);
  buildTimer = setTimeout(buildOutput, immediate ? 0 : 150);
}

function applyScale(percent) {
  if (!originalImage) return;
  widthInput.value = Math.max(1, Math.round(originalImage.naturalWidth * percent / 100));
  heightInput.value = Math.max(1, Math.round(originalImage.naturalHeight * percent / 100));
  refresh(true);
}

fileInput.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  if (!file.type || file.type.indexOf('image/') !== 0) {
    originalInfo.textContent = 'That file is not an image.';
    return;
  }
  if (imgObjectUrl) {
    URL.revokeObjectURL(imgObjectUrl);
    imgObjectUrl = null;
  }
  const img = new Image();
  img.onload = () => {
    originalImage = img;
    widthInput.value = img.naturalWidth;
    heightInput.value = img.naturalHeight;
    if (file.type === 'image/jpeg') {
      formatSelect.value = 'jpeg';
    } else if (file.type === 'image/webp') {
      formatSelect.value = 'webp';
    } else {
      formatSelect.value = 'png';
    }
    syncFormatControls();
    originalInfo.textContent = 'Original: ' + img.naturalWidth + ' \u00d7 ' + img.naturalHeight + ' px';
    controlsSection.style.display = '';
    refresh(true);
  };
  img.onerror = () => {
    originalInfo.textContent = 'That image could not be read. Try another file.';
  };
  imgObjectUrl = URL.createObjectURL(file);
  img.src = imgObjectUrl;
});

widthInput.addEventListener('input', () => {
  if (lockAspect.checked && originalImage) {
    const widthVal = parseInt(widthInput.value, 10);
    if (Number.isFinite(widthVal) && widthVal > 0) {
      const ratio = originalImage.naturalHeight / originalImage.naturalWidth;
      heightInput.value = Math.max(1, Math.round(widthVal * ratio));
    }
  }
  refresh(false);
});

heightInput.addEventListener('input', () => {
  if (lockAspect.checked && originalImage) {
    const heightVal = parseInt(heightInput.value, 10);
    if (Number.isFinite(heightVal) && heightVal > 0) {
      const ratio = originalImage.naturalWidth / originalImage.naturalHeight;
      widthInput.value = Math.max(1, Math.round(heightVal * ratio));
    }
  }
  refresh(false);
});

lockAspect.addEventListener('change', () => {
  if (lockAspect.checked && originalImage) {
    const widthVal = parseInt(widthInput.value, 10);
    if (Number.isFinite(widthVal) && widthVal > 0) {
      const ratio = originalImage.naturalHeight / originalImage.naturalWidth;
      heightInput.value = Math.max(1, Math.round(widthVal * ratio));
    }
  }
  refresh(false);
});

formatSelect.addEventListener('change', () => {
  syncFormatControls();
  refresh(true);
});

qualityRange.addEventListener('input', () => {
  updateQualityLabel();
  refresh(false);
});

scaleButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    applyScale(parseInt(btn.dataset.scale, 10));
  });
});

presetButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    if (!originalImage) return;
    widthInput.value = btn.dataset.width;
    heightInput.value = btn.dataset.height;
    lockAspect.checked = false;
    refresh(true);
  });
});

if (cropFill) {
  cropFill.addEventListener('change', () => {
    refresh(true);
  });
}

downloadBtn.addEventListener('click', () => {
  if (!outputUrl) return;
  const target = getTarget();
  if (target.error) return;
  const a = document.createElement('a');
  a.download = 'resized-' + target.w + 'x' + target.h + '.' + outputExt;
  a.href = outputUrl;
  a.click();
});

startOverBtn.addEventListener('click', () => {
  fileInput.value = '';
  originalImage = null;
  if (imgObjectUrl) {
    URL.revokeObjectURL(imgObjectUrl);
    imgObjectUrl = null;
  }
  releaseOutput();
  outputToken++;
  controlsSection.style.display = 'none';
  originalInfo.textContent = '';
  resultInfo.textContent = '';
  canvas.width = 0;
  canvas.height = 0;
});

updateQualityLabel();
syncFormatControls();
