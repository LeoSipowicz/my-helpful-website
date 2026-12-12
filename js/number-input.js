function parseNumericInput(raw) {
  if (raw === null || raw === undefined) return NaN;
  let s = String(raw).trim();
  if (!s) return NaN;

  s = s.replace(/[\s\u00a0\u202f]/g, '');
  s = s.replace(/[$€£¥₹]/g, '');
  s = s.replace(/%/g, '');
  if (!s) return NaN;

  let sign = 1;
  if (s[0] === '+') {
    s = s.slice(1);
  } else if (s[0] === '-') {
    sign = -1;
    s = s.slice(1);
  }
  if (!s || /[^0-9.,eE+\-]/.test(s)) return NaN;

  let exponent = '';
  const expMatch = s.match(/[eE][+-]?\d+$/);
  if (expMatch) {
    exponent = expMatch[0];
    s = s.slice(0, s.length - exponent.length);
  }
  if (!s) return NaN;

  const dot = s.lastIndexOf('.');
  const comma = s.lastIndexOf(',');
  let normalized;

  if (dot !== -1 && comma !== -1) {
    normalized = dot > comma ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(/,/g, '.');
  } else if (comma !== -1) {
    if (/^\d{1,3}(,\d{3})+$/.test(s)) {
      normalized = s.replace(/,/g, '');
    } else if (/^\d+,\d{1,2}$/.test(s)) {
      normalized = s.replace(',', '.');
    } else {
      normalized = s.replace(/,/g, '');
    }
  } else if (dot !== -1) {
    normalized = /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s;
  } else {
    normalized = s;
  }

  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return NaN;

  const value = Number(normalized + exponent);
  if (!Number.isFinite(value)) return NaN;
  return sign * value;
}
