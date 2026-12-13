const previewEl = document.getElementById('gg-preview');
const previewLabel = document.getElementById('gg-preview-label');
const typeSelect = document.getElementById('gg-type');
const angleGroup = document.getElementById('gg-angle-group');
const angleRange = document.getElementById('gg-angle-range');
const angleNumber = document.getElementById('gg-angle');
const stopsList = document.getElementById('gg-stops');
const addBtn = document.getElementById('gg-add');
const randomBtn = document.getElementById('gg-random');
const reverseBtn = document.getElementById('gg-reverse');
const presetsEl = document.getElementById('gg-presets');
const cssEl = document.getElementById('gg-css');
const copyCssBtn = document.getElementById('gg-copy-css');
const copyLinkBtn = document.getElementById('gg-copy-link');
const statusEl = document.getElementById('gg-status');

const MAX_STOPS = 8;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

const PRESETS = [
  { name: 'Sunset', stops: [['#ff7e5f', 0], ['#feb47b', 100]] },
  { name: 'Ocean', stops: [['#2e3192', 0], ['#1bffff', 100]] },
  { name: 'Forest', stops: [['#134e5e', 0], ['#71b280', 100]] },
  { name: 'Candy', stops: [['#fc5c7d', 0], ['#6a82fb', 100]] },
  { name: 'Ember', stops: [['#f12711', 0], ['#f5af19', 100]] },
  { name: 'Dusk', stops: [['#654ea3', 0], ['#eaafc8', 100]] }
];

let state = createState(PRESETS[0].stops, 135, 'linear');
let statusTimer = null;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function createState(stops, angle, type) {
  return {
    type: type,
    angle: clamp(Math.round(angle), 0, 360),
    stops: stops.map(stop => ({ color: stop[0].toLowerCase(), pos: clamp(Math.round(stop[1]), 0, 100) }))
  };
}

function normalizeHex(value) {
  let hex = String(value).trim();
  if (hex.charAt(0) !== '#') hex = '#' + hex;
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    hex = '#' + hex.slice(1).split('').map(character => character + character).join('');
  }
  return HEX_RE.test(hex) ? hex.toLowerCase() : null;
}

function hexToRgb(hex) {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16)
  };
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(value => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')).join('');
}

function mixHex(from, to, amount) {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  return rgbToHex(
    a.r + (b.r - a.r) * amount,
    a.g + (b.g - a.g) * amount,
    a.b + (b.b - a.b) * amount
  );
}

function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s /= 100;
  l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

function sortedStops() {
  return state.stops
    .map((stop, index) => ({ color: stop.color, pos: stop.pos, index: index }))
    .sort((a, b) => a.pos - b.pos || a.index - b.index);
}

function gradientString() {
  const parts = sortedStops().map(stop => stop.color.toUpperCase() + ' ' + stop.pos + '%');
  if (state.type === 'radial') {
    return 'radial-gradient(circle at center, ' + parts.join(', ') + ')';
  }
  return 'linear-gradient(' + state.angle + 'deg, ' + parts.join(', ') + ')';
}

function describeGradient() {
  return state.type === 'radial' ? 'Radial' : 'Linear ' + state.angle + 'deg';
}

function serialize() {
  const stops = state.stops.map(stop => stop.color.slice(1) + ',' + stop.pos).join('|');
  return state.type + ';' + state.angle + ';' + stops;
}

function parseSerialized(text) {
  const parts = String(text).split(';');
  if (parts.length !== 3) return null;
  const type = parts[0];
  if (type !== 'linear' && type !== 'radial') return null;
  const angle = parseInt(parts[1], 10);
  if (!Number.isFinite(angle)) return null;
  if (!parts[2]) return null;

  const stops = [];
  for (const chunk of parts[2].split('|')) {
    const pair = chunk.split(',');
    if (pair.length !== 2) return null;
    if (!/^[0-9a-fA-F]{6}$/.test(pair[0])) return null;
    const pos = parseInt(pair[1], 10);
    if (!Number.isFinite(pos)) return null;
    stops.push({ color: '#' + pair[0].toLowerCase(), pos: clamp(pos, 0, 100) });
  }
  if (stops.length < 2 || stops.length > MAX_STOPS) return null;
  return { type: type, angle: clamp(angle, 0, 360), stops: stops };
}

function updateUrl() {
  const hash = '#g=' + encodeURIComponent(serialize());
  if (window.location.hash === hash) return;
  try {
    history.replaceState(null, '', hash);
  } catch (error) {
    // Ignore environments that block history updates.
  }
}

function loadFromHash() {
  const hash = window.location.hash;
  if (hash.indexOf('#g=') !== 0) return false;
  let decoded;
  try {
    decoded = decodeURIComponent(hash.slice(3));
  } catch (error) {
    return false;
  }
  const parsed = parseSerialized(decoded);
  if (!parsed) return false;
  state = parsed;
  return true;
}

function publish(message) {
  statusEl.textContent = message;
  if (statusTimer) clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    statusEl.textContent = '';
    statusTimer = null;
  }, 2000);
}

function syncAll() {
  const gradient = gradientString();
  previewEl.style.backgroundImage = gradient;
  previewLabel.textContent = describeGradient();
  cssEl.textContent = 'background-image: ' + gradient + ';';
  addBtn.disabled = state.stops.length >= MAX_STOPS;
  updateUrl();
}

function syncControls() {
  typeSelect.value = state.type;
  angleRange.value = String(state.angle);
  angleNumber.value = String(state.angle);
  angleGroup.hidden = state.type !== 'linear';
}

function renderPresets() {
  presetsEl.innerHTML = '';
  PRESETS.forEach(preset => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gg-preset';
    button.setAttribute('aria-label', preset.name + ' gradient preset');

    const swatch = document.createElement('span');
    swatch.className = 'gg-preset-swatch';
    swatch.style.background = 'linear-gradient(135deg, ' + preset.stops.map(stop => stop[0]).join(', ') + ')';

    const label = document.createElement('span');
    label.textContent = preset.name;

    button.append(swatch, label);
    button.addEventListener('click', () => {
      state.stops = preset.stops.map(stop => ({ color: stop[0].toLowerCase(), pos: stop[1] }));
      renderStops();
      syncAll();
    });
    presetsEl.append(button);
  });
}

function renderStops() {
  stopsList.innerHTML = '';
  state.stops.forEach((stop, index) => {
    const item = document.createElement('li');
    item.className = 'gg-stop';

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = stop.color;
    picker.setAttribute('aria-label', 'Color ' + (index + 1) + ' picker');

    const hex = document.createElement('input');
    hex.type = 'text';
    hex.value = stop.color.toUpperCase();
    hex.spellcheck = false;
    hex.autocomplete = 'off';
    hex.setAttribute('aria-label', 'Color ' + (index + 1) + ' hex value');

    const posWrap = document.createElement('div');
    posWrap.className = 'gg-pos-wrap';

    const pos = document.createElement('input');
    pos.type = 'number';
    pos.min = '0';
    pos.max = '100';
    pos.step = '1';
    pos.value = String(stop.pos);
    pos.setAttribute('aria-label', 'Color ' + (index + 1) + ' position percent');

    const pct = document.createElement('span');
    pct.className = 'gg-pct';
    pct.textContent = '%';

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'gg-remove';
    remove.textContent = '\u00d7';
    remove.setAttribute('aria-label', 'Remove color ' + (index + 1));
    remove.disabled = state.stops.length <= 2;

    posWrap.append(pos, pct);
    item.append(picker, hex, posWrap, remove);

    picker.addEventListener('input', () => {
      stop.color = picker.value;
      hex.value = picker.value.toUpperCase();
      hex.classList.remove('invalid');
      syncAll();
    });

    hex.addEventListener('input', () => {
      const value = normalizeHex(hex.value);
      if (!value) {
        hex.classList.add('invalid');
        return;
      }
      hex.classList.remove('invalid');
      stop.color = value;
      picker.value = stop.color;
      syncAll();
    });

    hex.addEventListener('blur', () => {
      hex.value = stop.color.toUpperCase();
      hex.classList.remove('invalid');
    });

    pos.addEventListener('input', () => {
      const value = parseFloat(pos.value);
      if (!Number.isFinite(value)) return;
      stop.pos = clamp(Math.round(value), 0, 100);
      syncAll();
    });

    pos.addEventListener('blur', () => {
      pos.value = String(stop.pos);
    });

    remove.addEventListener('click', () => {
      if (state.stops.length <= 2) return;
      state.stops.splice(index, 1);
      renderStops();
      syncAll();
    });

    stopsList.append(item);
  });
}

function addStop() {
  if (state.stops.length >= MAX_STOPS) return;
  const stops = sortedStops();
  let left = stops[0];
  let right = stops[stops.length - 1];
  let gap = -1;

  for (let i = 0; i < stops.length - 1; i++) {
    const distance = stops[i + 1].pos - stops[i].pos;
    if (distance > gap) {
      gap = distance;
      left = stops[i];
      right = stops[i + 1];
    }
  }

  let pos = Math.round((left.pos + right.pos) / 2);
  if (left.pos === right.pos) pos = 50;
  const amount = right.pos === left.pos ? 0.5 : (pos - left.pos) / (right.pos - left.pos);
  const color = mixHex(left.color, right.color, clamp(amount, 0, 1));

  state.stops.push({ color: color, pos: pos });
  renderStops();
  syncAll();
}

function randomize() {
  const count = 2 + Math.floor(Math.random() * 2);
  const base = Math.random() * 360;
  const hues = [];
  for (let i = 0; i < count; i++) {
    hues.push(base + i * (35 + Math.random() * 45));
  }
  state.stops = hues.map((hue, index) => ({
    color: hslToHex(hue, 55 + Math.random() * 25, 45 + Math.random() * 12),
    pos: Math.round((index * 100) / (count - 1))
  }));
  renderStops();
  syncAll();
}

function reverse() {
  state.stops = state.stops
    .map(stop => ({ color: stop.color, pos: 100 - stop.pos }))
    .reverse()
    .sort((a, b) => a.pos - b.pos);
  renderStops();
  syncAll();
}

function fallbackCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '-1000px';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand('copy');
  } catch (error) {
    // Ignore copy failures.
  }
  document.body.removeChild(area);
}

function copyText(text, message) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      publish(message);
    }).catch(() => {
      fallbackCopy(text);
      publish(message);
    });
  } else {
    fallbackCopy(text);
    publish(message);
  }
}

addBtn.addEventListener('click', addStop);
randomBtn.addEventListener('click', randomize);
reverseBtn.addEventListener('click', reverse);

typeSelect.addEventListener('change', () => {
  state.type = typeSelect.value === 'radial' ? 'radial' : 'linear';
  angleGroup.hidden = state.type !== 'linear';
  syncAll();
});

angleRange.addEventListener('input', () => {
  state.angle = clamp(parseInt(angleRange.value, 10) || 0, 0, 360);
  angleNumber.value = String(state.angle);
  syncAll();
});

angleNumber.addEventListener('input', () => {
  const value = parseInt(angleNumber.value, 10);
  if (!Number.isFinite(value)) return;
  state.angle = clamp(value, 0, 360);
  angleRange.value = String(state.angle);
  syncAll();
});

angleNumber.addEventListener('blur', () => {
  angleNumber.value = String(state.angle);
});

copyCssBtn.addEventListener('click', () => {
  copyText('background-image: ' + gradientString() + ';', 'CSS copied');
});

copyLinkBtn.addEventListener('click', () => {
  copyText(window.location.href.split('#')[0] + '#g=' + encodeURIComponent(serialize()), 'Link copied');
});

window.addEventListener('hashchange', () => {
  if (loadFromHash()) {
    syncControls();
    renderStops();
    syncAll();
  }
});

renderPresets();
loadFromHash();
syncControls();
renderStops();
syncAll();
