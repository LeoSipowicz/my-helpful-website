(function () {
  'use strict';

  const UNICODE_FRACTIONS = {
    '\u00BC': 1 / 4,
    '\u00BD': 1 / 2,
    '\u00BE': 3 / 4,
    '\u2150': 1 / 7,
    '\u2151': 1 / 9,
    '\u2152': 1 / 10,
    '\u2153': 1 / 3,
    '\u2154': 2 / 3,
    '\u2155': 1 / 5,
    '\u2156': 2 / 5,
    '\u2157': 3 / 5,
    '\u2158': 4 / 5,
    '\u2159': 1 / 6,
    '\u215A': 5 / 6,
    '\u215B': 1 / 8,
    '\u215C': 3 / 8,
    '\u215D': 5 / 8,
    '\u215E': 7 / 8
  };

  const U = '[\\u00BC-\\u00BE\\u2150-\\u215E]';
  const FRAC = '\\d+\\s*\\/\\s*\\d+';
  const MIX_ASCII = '\\d+\\s+' + FRAC;
  const MIX_UNI = '\\d+\\s*' + U;
  const NUM = '\\d+(?:\\.\\d+)?|\\.\\d+';
  const SINGLE = '(?:' + MIX_ASCII + '|' + MIX_UNI + '|' + FRAC + '|' + U + '|' + NUM + ')';
  const RANGE = SINGLE + '(?:\\s*-\\s*|\\s+to\\s+)' + SINGLE;
  const QUANTITY = '(?:' + RANGE + '|' + SINGLE + ')';
  const LINE_RE = new RegExp('^(\\s*)([-*\\u2022\\u00B7]\\s+)?(' + QUANTITY + ')(?![0-9A-Za-z./\\u00BC-\\u00BE\\u2150-\\u215E])');

  const originalInput = document.getElementById('rs-original');
  const desiredInput = document.getElementById('rs-desired');
  const quickButtons = document.querySelectorAll('.rs-quick-btn');
  const factorEl = document.getElementById('rs-factor');
  const errorEl = document.getElementById('rs-error');
  const ingredientsEl = document.getElementById('rs-ingredients');
  const exampleBtn = document.getElementById('rs-example');
  const resetBtn = document.getElementById('rs-reset');
  const copyBtn = document.getElementById('rs-copy');
  const copyFeedback = document.getElementById('rs-copy-feedback');
  const outputEl = document.getElementById('rs-output');

  const EXAMPLE = [
    '2 cups all-purpose flour',
    '2 tbsp sugar',
    '1 tsp baking powder',
    '1/2 tsp salt',
    '1 1/2 cups milk',
    '2 large eggs',
    '3 tbsp melted butter',
    '1/2 tsp vanilla extract'
  ].join('\n');

  let lastCopyText = '';
  let feedbackTimer = null;

  function parseSingle(text) {
    const t = text.trim();
    let m = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(t);
    if (m) {
      const d = Number(m[3]);
      if (!d) return null;
      return Number(m[1]) + Number(m[2]) / d;
    }
    m = /^(\d+)\s*([\u00BC-\u00BE\u2150-\u215E])$/.exec(t);
    if (m) {
      const frac = UNICODE_FRACTIONS[m[2]];
      if (frac === undefined) return null;
      return Number(m[1]) + frac;
    }
    m = /^(\d+)\s*\/\s*(\d+)$/.exec(t);
    if (m) {
      const d = Number(m[2]);
      if (!d) return null;
      return Number(m[1]) / d;
    }
    m = /^([\u00BC-\u00BE\u2150-\u215E])$/.exec(t);
    if (m) {
      const frac = UNICODE_FRACTIONS[m[1]];
      return frac === undefined ? null : frac;
    }
    m = /^(\d+(?:\.\d+)?|\.\d+)$/.exec(t);
    if (m) {
      const val = Number(m[1]);
      return isFinite(val) ? val : null;
    }
    return null;
  }

  function splitRange(text) {
    const m = /^([\s\S]+?)(\s*-\s*|\s+to\s+)([\s\S]+)$/.exec(text);
    if (!m) return null;
    return { first: m[1], second: m[3], sep: m[2] };
  }

  function parseQuantityToken(text) {
    const r = splitRange(text);
    if (r) {
      const a = parseSingle(r.first);
      const b = parseSingle(r.second);
      if (a !== null && b !== null) {
        return { type: 'range', a: a, b: b, sep: r.sep };
      }
      return null;
    }
    const v = parseSingle(text);
    if (v !== null) return { type: 'single', value: v };
    return null;
  }

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a || 1;
  }

  function formatQuantity(value) {
    if (!isFinite(value)) return '';
    if (value <= 0) return '0';
    const rounded = Math.round(value * 10000) / 10000;
    const whole = Math.floor(rounded + 1e-9);
    const frac = rounded - whole;
    if (frac < 0.0001) return String(whole);
    if (1 - frac < 0.0001) return String(whole + 1);

    const denoms = [2, 3, 4, 6, 8, 12, 16];
    let best = null;
    for (let i = 0; i < denoms.length; i++) {
      const d = denoms[i];
      const n = Math.round(frac * d);
      if (n <= 0 || n >= d) continue;
      const err = Math.abs(frac - n / d);
      if (err <= 0.005) {
        const g = gcd(n, d);
        const cand = { n: n / g, d: d / g, err: err };
        if (!best || cand.d < best.d || (cand.d === best.d && cand.err < best.err)) {
          best = cand;
        }
      }
    }
    if (best) {
      const fracStr = best.n + '/' + best.d;
      if (whole === 0) return fracStr;
      return whole + ' ' + fracStr;
    }
    return String(rounded);
  }

  function formatFactor(factor) {
    return String(Math.round(factor * 1000) / 1000);
  }

  function readPositive(text) {
    const t = text.trim();
    if (t === '') return null;
    const value = parseSingle(t);
    if (value === null || !isFinite(value) || value <= 0 || value > 100000) return null;
    return value;
  }

  function scaleLine(line, factor) {
    const m = LINE_RE.exec(line);
    if (!m) return { text: line, parsed: false };
    const prefix = m[1] + (m[2] || '');
    const qText = m[3];
    const parsed = parseQuantityToken(qText);
    if (!parsed) return { text: line, parsed: false };
    const rest = line.slice(m[0].length);
    let quantity;
    if (Math.abs(factor - 1) < 1e-9) {
      quantity = qText;
    } else if (parsed.type === 'range') {
      quantity = formatQuantity(parsed.a * factor) + parsed.sep + formatQuantity(parsed.b * factor);
    } else {
      quantity = formatQuantity(parsed.value * factor);
    }
    return {
      text: prefix + quantity + rest,
      parsed: true,
      prefix: prefix,
      quantity: quantity,
      rest: rest
    };
  }

  function updateQuickState(factor) {
    quickButtons.forEach(function (button) {
      const f = Number(button.dataset.factor);
      button.classList.toggle('active', Math.abs(factor - f) < 0.0005);
    });
  }

  function showEmpty(message) {
    outputEl.textContent = '';
    const empty = document.createElement('div');
    empty.className = 'rs-empty';
    empty.textContent = message;
    outputEl.appendChild(empty);
    copyBtn.disabled = true;
    lastCopyText = '';
  }

  function hideCopyFeedback() {
    window.clearTimeout(feedbackTimer);
    copyFeedback.style.display = 'none';
  }

  function showInvalid() {
    errorEl.textContent = 'Enter serving counts greater than 0.';
    errorEl.hidden = false;
    factorEl.textContent = '';
    quickButtons.forEach(function (button) { button.classList.remove('active'); });
    showEmpty('Scaled amounts will appear here.');
  }

  function render() {
    const original = readPositive(originalInput.value);
    const desired = readPositive(desiredInput.value);
    if (original === null || desired === null) {
      showInvalid();
      return;
    }
    const factor = desired / original;
    if (!isFinite(factor) || factor <= 0) {
      showInvalid();
      return;
    }

    errorEl.hidden = true;
    errorEl.textContent = '';
    factorEl.textContent = 'Scaling by ' + formatFactor(factor) + 'x';
    updateQuickState(factor);

    const rawLines = ingredientsEl.value.replace(/\r\n?/g, '\n').split('\n');
    const entries = [];
    rawLines.forEach(function (line) {
      if (line.trim() === '') return;
      entries.push(scaleLine(line, factor));
    });

    if (!entries.length) {
      showEmpty('Paste ingredients to see the scaled amounts.');
      return;
    }

    outputEl.textContent = '';
    entries.forEach(function (entry) {
      const lineEl = document.createElement('div');
      lineEl.className = 'rs-line';
      if (entry.parsed) {
        const qty = document.createElement('span');
        qty.className = 'rs-qty';
        qty.textContent = entry.quantity;
        lineEl.appendChild(document.createTextNode(entry.prefix));
        lineEl.appendChild(qty);
        lineEl.appendChild(document.createTextNode(entry.rest));
      } else {
        lineEl.textContent = entry.text;
      }
      outputEl.appendChild(lineEl);
    });

    lastCopyText = entries.map(function (entry) { return entry.text; }).join('\n');
    copyBtn.disabled = false;
  }

  quickButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      const original = readPositive(originalInput.value);
      if (original === null) {
        render();
        originalInput.focus();
        return;
      }
      const factor = Number(button.dataset.factor);
      const value = Math.round(original * factor * 1000) / 1000;
      desiredInput.value = String(value);
      hideCopyFeedback();
      render();
    });
  });

  [originalInput, desiredInput, ingredientsEl].forEach(function (el) {
    el.addEventListener('input', function () {
      hideCopyFeedback();
      render();
    });
  });

  exampleBtn.addEventListener('click', function () {
    originalInput.value = '4';
    desiredInput.value = '6';
    ingredientsEl.value = EXAMPLE;
    hideCopyFeedback();
    render();
  });

  resetBtn.addEventListener('click', function () {
    originalInput.value = '4';
    desiredInput.value = '6';
    ingredientsEl.value = '';
    hideCopyFeedback();
    render();
  });

  copyBtn.addEventListener('click', function () {
    if (!lastCopyText) return;
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    navigator.clipboard.writeText(lastCopyText).then(function () {
      copyFeedback.textContent = 'Copied!';
      copyFeedback.style.display = '';
      window.clearTimeout(feedbackTimer);
      feedbackTimer = window.setTimeout(function () {
        copyFeedback.style.display = 'none';
      }, 2000);
    }).catch(function () {});
  });

  render();
})();
