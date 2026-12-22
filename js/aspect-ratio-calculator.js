const sourceW = document.getElementById('ar-source-w');
const sourceH = document.getElementById('ar-source-h');
const sourceError = document.getElementById('ar-source-error');
const sourceResult = document.getElementById('ar-source-result');
const ratioOutput = document.getElementById('ar-ratio');
const decimalOutput = document.getElementById('ar-decimal');
const useRatioBtn = document.getElementById('ar-use-ratio');
const copyRatioBtn = document.getElementById('ar-copy-ratio');
const copyRatioFeedback = document.getElementById('ar-copy-ratio-feedback');

const ratioW = document.getElementById('ar-ratio-w');
const ratioH = document.getElementById('ar-ratio-h');
const targetW = document.getElementById('ar-target-w');
const targetH = document.getElementById('ar-target-h');
const targetError = document.getElementById('ar-target-error');
const targetResult = document.getElementById('ar-target-result');
const sizeOutput = document.getElementById('ar-size');
const sizeLabel = document.getElementById('ar-size-label');
const swapBtn = document.getElementById('ar-swap');
const copySizeBtn = document.getElementById('ar-copy-size');
const copySizeFeedback = document.getElementById('ar-copy-size-feedback');
const presets = document.querySelectorAll('.ar-preset');

let lastEdited = 'w';

function gcd(a, b) {
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}

function decimalsOf(value) {
  const text = String(value).trim();
  const dot = text.indexOf('.');
  if (dot === -1) return 0;
  return Math.min(text.length - dot - 1, 6);
}

function simplifyRatio(w, h, places) {
  const factor = Math.pow(10, Math.min(places, 6));
  const a = Math.round(w * factor);
  const b = Math.round(h * factor);
  const g = gcd(a, b);
  return { w: a / g, h: b / g };
}

function positive(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function trimNumber(value) {
  return String(Number(value.toFixed(4)));
}

function updateSource() {
  const w = positive(sourceW.value);
  const h = positive(sourceH.value);
  const valid = w !== null && h !== null;
  sourceError.hidden = valid;
  sourceResult.hidden = !valid;
  useRatioBtn.disabled = !valid;
  if (!valid) return null;
  const simplified = simplifyRatio(w, h, Math.max(decimalsOf(sourceW.value), decimalsOf(sourceH.value)));
  ratioOutput.textContent = simplified.w + ':' + simplified.h;
  decimalOutput.textContent = String(Number((w / h).toFixed(3)));
  return simplified;
}

function updatePresetState(rw, rh) {
  presets.forEach(button => {
    const pw = Number(button.dataset.rw);
    const ph = Number(button.dataset.rh);
    const match = rw !== null && rh !== null && Math.abs(rw * ph - rh * pw) < 1e-9;
    button.setAttribute('aria-pressed', match ? 'true' : 'false');
  });
}

function showTargetError() {
  targetError.hidden = false;
  targetResult.hidden = true;
}

function recomputeTarget(side) {
  const rw = positive(ratioW.value);
  const rh = positive(ratioH.value);
  updatePresetState(rw, rh);
  if (rw === null || rh === null) {
    showTargetError();
    return;
  }
  let w = positive(targetW.value);
  let h = positive(targetH.value);
  if (side === 'w') {
    if (w === null) {
      showTargetError();
      return;
    }
    h = Math.max(1, Math.round((w * rh) / rw));
    targetH.value = String(h);
  } else {
    if (h === null) {
      showTargetError();
      return;
    }
    w = Math.max(1, Math.round((h * rw) / rh));
    targetW.value = String(w);
  }
  targetError.hidden = true;
  targetResult.hidden = false;
  sizeOutput.textContent = w + ' x ' + h;
  sizeLabel.textContent = 'Pixel size at ' + trimNumber(rw) + ':' + trimNumber(rh);
}

function preferredSide() {
  if (positive(targetW.value) !== null) return 'w';
  if (positive(targetH.value) !== null) return 'h';
  return lastEdited;
}

function refreshTarget() {
  const hasW = positive(targetW.value) !== null;
  const hasH = positive(targetH.value) !== null;
  if (lastEdited === 'w' && hasW) {
    recomputeTarget('w');
  } else if (lastEdited === 'h' && hasH) {
    recomputeTarget('h');
  } else if (hasW) {
    recomputeTarget('w');
  } else if (hasH) {
    recomputeTarget('h');
  } else {
    recomputeTarget(lastEdited);
  }
}

function copyWithFeedback(text, feedback) {
  navigator.clipboard.writeText(text).then(() => {
    feedback.textContent = 'Copied!';
    feedback.style.display = '';
    window.clearTimeout(feedback._timer);
    feedback._timer = window.setTimeout(() => {
      feedback.style.display = 'none';
    }, 2000);
  }).catch(() => {});
}

sourceW.addEventListener('input', updateSource);
sourceH.addEventListener('input', updateSource);

ratioW.addEventListener('input', refreshTarget);
ratioH.addEventListener('input', refreshTarget);

targetW.addEventListener('input', () => {
  lastEdited = 'w';
  recomputeTarget('w');
});

targetH.addEventListener('input', () => {
  lastEdited = 'h';
  recomputeTarget('h');
});

presets.forEach(button => {
  button.addEventListener('click', () => {
    ratioW.value = button.dataset.rw;
    ratioH.value = button.dataset.rh;
    lastEdited = preferredSide();
    recomputeTarget(lastEdited);
  });
});

useRatioBtn.addEventListener('click', () => {
  const simplified = updateSource();
  if (!simplified) return;
  ratioW.value = String(simplified.w);
  ratioH.value = String(simplified.h);
  lastEdited = preferredSide();
  recomputeTarget(lastEdited);
});

swapBtn.addEventListener('click', () => {
  const previousW = ratioW.value;
  ratioW.value = ratioH.value;
  ratioH.value = previousW;
  lastEdited = preferredSide();
  recomputeTarget(lastEdited);
});

copyRatioBtn.addEventListener('click', () => {
  if (sourceResult.hidden) return;
  copyWithFeedback(ratioOutput.textContent, copyRatioFeedback);
});

copySizeBtn.addEventListener('click', () => {
  if (targetResult.hidden) return;
  copyWithFeedback(sizeOutput.textContent, copySizeFeedback);
});

updateSource();
recomputeTarget('w');
