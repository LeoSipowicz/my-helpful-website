const textPicker = document.getElementById('cc-text-color');
const textHex = document.getElementById('cc-text-hex');
const bgPicker = document.getElementById('cc-bg-color');
const bgHex = document.getElementById('cc-bg-hex');
const swapBtn = document.getElementById('cc-swap');
const ratioEl = document.getElementById('cc-ratio');
const previewEl = document.getElementById('cc-preview');
const suggestionEl = document.getElementById('cc-suggestion');
const suggestionText = document.getElementById('cc-suggestion-text');
const suggestionSwatch = document.getElementById('cc-suggest-swatch');
const suggestionHex = document.getElementById('cc-suggest-hex');
const applyBtn = document.getElementById('cc-apply-suggestion');
const copyBtn = document.getElementById('cc-copy');
const copyFeedback = document.getElementById('cc-copy-feedback');

const checks = [
  { el: document.getElementById('cc-check-aa-normal'), threshold: 4.5 },
  { el: document.getElementById('cc-check-aa-large'), threshold: 3 },
  { el: document.getElementById('cc-check-aaa-normal'), threshold: 7 },
  { el: document.getElementById('cc-check-aaa-large'), threshold: 4.5 },
  { el: document.getElementById('cc-check-ui'), threshold: 3 }
];

let currentSuggestion = null;

function parseHex(value) {
  let hex = String(value).trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
  if (hex.length === 3 || hex.length === 4) {
    hex = hex.split('').map(c => c + c).join('');
  }
  if (hex.length === 8) hex = hex.slice(0, 6);
  if (hex.length !== 6) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16)
  };
}

function formatHex(rgb) {
  return '#' + [rgb.r, rgb.g, rgb.b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function channelLuminance(value) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(rgb) {
  return 0.2126 * channelLuminance(rgb.r) + 0.7152 * channelLuminance(rgb.g) + 0.0722 * channelLuminance(rgb.b);
}

function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

function rgbToHsl(rgb) {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToRgb(h, s, l) {
  h /= 360;
  s /= 100;
  l /= 100;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  };
}

function findAccessibleText(fg, bg, target) {
  if (contrastRatio(fg, bg) >= target) return null;
  const hsl = rgbToHsl(fg);
  for (let step = 1; step <= 100; step++) {
    let best = null;
    [Math.max(0, hsl.l - step), Math.min(100, hsl.l + step)].forEach(lightness => {
      const rgb = hslToRgb(hsl.h, hsl.s, lightness);
      const ratio = contrastRatio(rgb, bg);
      if (ratio >= target && (!best || ratio > best.ratio)) {
        best = { rgb, ratio };
      }
    });
    if (best) return best;
  }
  return null;
}

function update() {
  const fg = parseHex(textPicker.value);
  const bg = parseHex(bgPicker.value);
  if (!fg || !bg) return;

  const ratio = contrastRatio(fg, bg);
  ratioEl.textContent = ratio.toFixed(2) + ':1';
  previewEl.style.color = formatHex(fg);
  previewEl.style.background = formatHex(bg);

  checks.forEach(check => {
    const pass = ratio >= check.threshold;
    check.el.classList.toggle('pass', pass);
    check.el.classList.toggle('fail', !pass);
    check.el.querySelector('strong').textContent = pass ? 'Pass' : 'Fail';
  });

  const suggestion = findAccessibleText(fg, bg, 4.5);
  if (suggestion) {
    currentSuggestion = formatHex(suggestion.rgb);
    suggestionEl.hidden = false;
    suggestionText.textContent = 'This pairing fails AA for normal text. A nearby text color that passes:';
    suggestionSwatch.style.background = currentSuggestion;
    suggestionHex.textContent = currentSuggestion.toUpperCase() + ' (' + suggestion.ratio.toFixed(2) + ':1)';
  } else {
    currentSuggestion = null;
    suggestionEl.hidden = true;
  }
}

function bindColor(picker, field) {
  picker.addEventListener('input', () => {
    field.value = picker.value.toUpperCase();
    field.classList.remove('invalid');
    update();
  });
  field.addEventListener('input', () => {
    const rgb = parseHex(field.value);
    if (!rgb) {
      field.classList.add('invalid');
      return;
    }
    field.classList.remove('invalid');
    picker.value = formatHex(rgb);
    update();
  });
  field.addEventListener('blur', () => {
    const rgb = parseHex(field.value);
    if (!rgb) {
      field.value = picker.value.toUpperCase();
      field.classList.remove('invalid');
      return;
    }
    field.value = formatHex(rgb).toUpperCase();
  });
}

bindColor(textPicker, textHex);
bindColor(bgPicker, bgHex);

swapBtn.addEventListener('click', () => {
  const previousText = textPicker.value;
  textPicker.value = bgPicker.value;
  bgPicker.value = previousText;
  textHex.value = textPicker.value.toUpperCase();
  bgHex.value = bgPicker.value.toUpperCase();
  textHex.classList.remove('invalid');
  bgHex.classList.remove('invalid');
  update();
});

applyBtn.addEventListener('click', () => {
  if (!currentSuggestion) return;
  textPicker.value = currentSuggestion;
  textHex.value = currentSuggestion.toUpperCase();
  textHex.classList.remove('invalid');
  update();
});

copyBtn.addEventListener('click', () => {
  const fg = parseHex(textPicker.value);
  const bg = parseHex(bgPicker.value);
  if (!fg || !bg) return;
  const ratio = contrastRatio(fg, bg);
  const lines = [
    'Contrast ratio: ' + ratio.toFixed(2) + ':1',
    'Text ' + formatHex(fg).toUpperCase() + ' on background ' + formatHex(bg).toUpperCase(),
    'AA normal: ' + (ratio >= 4.5 ? 'Pass' : 'Fail'),
    'AA large: ' + (ratio >= 3 ? 'Pass' : 'Fail'),
    'AAA normal: ' + (ratio >= 7 ? 'Pass' : 'Fail'),
    'AAA large: ' + (ratio >= 4.5 ? 'Pass' : 'Fail')
  ];
  navigator.clipboard.writeText(lines.join('\n')).then(() => {
    copyFeedback.textContent = 'Copied!';
    copyFeedback.style.display = 'inline';
    setTimeout(() => { copyFeedback.style.display = 'none'; }, 2000);
  }).catch(() => {});
});

textHex.value = textPicker.value.toUpperCase();
bgHex.value = bgPicker.value.toUpperCase();
update();
