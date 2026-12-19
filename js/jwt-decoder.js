const inputEl = document.getElementById('jwt-input');
const messageEl = document.getElementById('jwt-message');
const resultEl = document.getElementById('jwt-result');
const summaryEl = document.getElementById('jwt-summary');
const timesEl = document.getElementById('jwt-times');
const headerCodeEl = document.getElementById('jwt-header');
const payloadCodeEl = document.getElementById('jwt-payload');
const copyHeaderBtn = document.getElementById('jwt-copy-header');
const copyPayloadBtn = document.getElementById('jwt-copy-payload');
const copyStatusEl = document.getElementById('jwt-copy-status');
const verifyBtn = document.getElementById('jwt-verify');
const secretEl = document.getElementById('jwt-secret');
const verifyResultEl = document.getElementById('jwt-verify-result');
const verifyNoteEl = document.getElementById('jwt-verify-note');
const exampleBtn = document.getElementById('jwt-example');
const clearBtn = document.getElementById('jwt-clear');

const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const HMAC_HASHES = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
const EXAMPLE_SECRET = 'helpful-website-demo-secret';
const EXAMPLE_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc5NjA4MzIwMCwibmJmIjoxNzk2MDgzMjAwLCJleHAiOjQwNzA5MDg4MDB9.tVsNqPral4dKeTZM8iOwEO5vwLE1CcaUGtGXuJ40GTs';

let current = null;
let copyTimer = null;

function base64UrlToBytes(part) {
  let b64 = part.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeSegment(segment, label) {
  if (!BASE64URL_RE.test(segment)) {
    return { error: 'The ' + label + ' is not valid Base64url.' };
  }
  try {
    const bytes = base64UrlToBytes(segment);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { value: JSON.parse(text) };
  } catch (error) {
    return { error: 'The ' + label + ' could not be decoded as JSON.' };
  }
}

function parseToken(raw) {
  let text = raw.trim();
  if (!text) return { empty: true };

  text = text.replace(/^Bearer\s+/i, '');
  if ((text.charAt(0) === '"' && text.charAt(text.length - 1) === '"') ||
      (text.charAt(0) === "'" && text.charAt(text.length - 1) === "'")) {
    text = text.slice(1, -1);
  }
  text = text.replace(/\s+/g, '');

  const parts = text.split('.');
  if (parts.length !== 3) {
    return { error: 'A JWT has three parts separated by dots: header.payload.signature.' };
  }

  const headerB64 = parts[0];
  const payloadB64 = parts[1];
  const signatureB64 = parts[2];

  if (!headerB64 || !payloadB64) {
    return { error: 'The header and payload cannot be empty.' };
  }
  if (signatureB64 !== '' && !BASE64URL_RE.test(signatureB64)) {
    return { error: 'The signature is not valid Base64url.' };
  }

  const header = decodeSegment(headerB64, 'header');
  if (header.error) return { error: header.error };
  const payload = decodeSegment(payloadB64, 'payload');
  if (payload.error) return { error: payload.error };

  if (header.value === null || typeof header.value !== 'object' || Array.isArray(header.value)) {
    return { error: 'The header must be a JSON object.' };
  }
  if (payload.value === null || typeof payload.value !== 'object' || Array.isArray(payload.value)) {
    return { error: 'The payload must be a JSON object.' };
  }

  return {
    headerB64: headerB64,
    payloadB64: payloadB64,
    signatureB64: signatureB64,
    header: header.value,
    payload: payload.value
  };
}

function numberClaim(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function formatDate(date) {
  try {
    return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
  } catch (error) {
    return date.toISOString();
  }
}

function formatDuration(totalSeconds) {
  let seconds = Math.floor(Math.abs(totalSeconds));
  const days = Math.floor(seconds / 86400);
  seconds -= days * 86400;
  const hours = Math.floor(seconds / 3600);
  seconds -= hours * 3600;
  const minutes = Math.floor(seconds / 60);
  seconds -= minutes * 60;

  const parts = [];
  if (days) parts.push(days + ' day' + (days === 1 ? '' : 's'));
  if (hours) parts.push(hours + ' hour' + (hours === 1 ? '' : 's'));
  if (minutes) parts.push(minutes + ' minute' + (minutes === 1 ? '' : 's'));
  if (!days && !hours && (seconds || !minutes)) {
    parts.push(seconds + ' second' + (seconds === 1 ? '' : 's'));
  }
  return parts.slice(0, 2).join(', ') || '0 seconds';
}

function relativeTime(targetSeconds, nowSeconds) {
  const delta = targetSeconds - nowSeconds;
  if (Math.abs(delta) < 1) return 'now';
  const text = formatDuration(delta);
  return delta > 0 ? 'in ' + text : text + ' ago';
}

function appendBadge(text, className) {
  const badge = document.createElement('span');
  badge.className = 'jwt-badge ' + className;
  badge.textContent = text;
  summaryEl.append(badge);
}

function renderSummary(token, now) {
  summaryEl.innerHTML = '';

  const rawAlg = token.header.alg;
  const alg = typeof rawAlg === 'string' && rawAlg.trim() ? rawAlg.trim() : 'Not specified';
  let algClass = 'jwt-badge-neutral';
  if (alg.toLowerCase() === 'none') algClass = 'jwt-badge-invalid';
  appendBadge('Algorithm: ' + alg, algClass);

  const exp = numberClaim(token.payload.exp);
  if (exp === null) {
    appendBadge('No exp claim', 'jwt-badge-neutral');
  } else if (now >= exp) {
    appendBadge('Expired', 'jwt-badge-invalid');
  } else {
    appendBadge('Not expired', 'jwt-badge-valid');
  }

  const nbf = numberClaim(token.payload.nbf);
  if (nbf !== null && now < nbf) {
    appendBadge('Not active yet', 'jwt-badge-warning');
  }

  const sigAlg = typeof rawAlg === 'string' ? rawAlg.trim() : '';
  if (!token.signatureB64 || sigAlg.toLowerCase() === 'none') {
    appendBadge('Unsigned', 'jwt-badge-invalid');
  }
}

function renderTimes(token, now) {
  timesEl.innerHTML = '';
  const claims = [
    ['iat', 'Issued at'],
    ['nbf', 'Not before'],
    ['exp', 'Expires']
  ];

  claims.forEach(([key, label]) => {
    if (!(key in token.payload)) return;

    const item = document.createElement('li');

    const labelEl = document.createElement('span');
    labelEl.className = 'jwt-time-label';
    labelEl.textContent = label + ' (' + key + ')';

    const valueEl = document.createElement('span');
    valueEl.className = 'jwt-time-value';

    const relEl = document.createElement('span');
    relEl.className = 'jwt-time-rel';

    const value = numberClaim(token.payload[key]);
    if (value === null) {
      valueEl.textContent = 'Not a numeric timestamp';
    } else {
      const date = new Date(value * 1000);
      if (!Number.isFinite(date.getTime())) {
        valueEl.textContent = 'Out of range';
      } else {
        valueEl.textContent = formatDate(date);
        relEl.textContent = relativeTime(value, now);
      }
    }

    item.append(labelEl, valueEl, relEl);
    timesEl.append(item);
  });

  timesEl.hidden = timesEl.children.length === 0;
}

function setMessage(text) {
  if (text) {
    messageEl.textContent = text;
    messageEl.hidden = false;
  } else {
    messageEl.textContent = '';
    messageEl.hidden = true;
  }
}

function setCopyStatus(text) {
  copyStatusEl.textContent = text;
  if (copyTimer) clearTimeout(copyTimer);
  copyTimer = null;
  if (text) {
    copyTimer = setTimeout(() => {
      copyStatusEl.textContent = '';
      copyTimer = null;
    }, 2500);
  }
}

function clearVerifyResult() {
  verifyResultEl.textContent = '';
  verifyResultEl.className = 'jwt-verify-result';
}

function updateVerifyNote(token) {
  const alg = typeof token.header.alg === 'string' ? token.header.alg.trim() : '';
  if (HMAC_HASHES[alg]) {
    verifyNoteEl.textContent = 'Supports ' + alg + ' with the shared secret. The example token uses the demo secret ' + EXAMPLE_SECRET + '.';
  } else if (/^(RS|ES|PS)/.test(alg)) {
    verifyNoteEl.textContent = alg + ' uses a public key, so it is not verified here. Use the decoded values to check it with your key.';
  } else if (!alg || alg.toLowerCase() === 'none') {
    verifyNoteEl.textContent = 'This token does not name an HMAC algorithm. Signature verification supports HS256, HS384, and HS512.';
  } else {
    verifyNoteEl.textContent = 'Signature verification supports HS256, HS384, and HS512 tokens.';
  }
}

function update() {
  clearVerifyResult();
  setCopyStatus('');

  const parsed = parseToken(inputEl.value);
  if (parsed.empty) {
    current = null;
    setMessage('');
    resultEl.hidden = true;
    headerCodeEl.textContent = '';
    payloadCodeEl.textContent = '';
    return;
  }
  if (parsed.error) {
    current = null;
    setMessage(parsed.error);
    resultEl.hidden = true;
    headerCodeEl.textContent = '';
    payloadCodeEl.textContent = '';
    return;
  }

  current = parsed;
  setMessage('');

  const now = Date.now() / 1000;
  headerCodeEl.textContent = JSON.stringify(parsed.header, null, 2);
  payloadCodeEl.textContent = JSON.stringify(parsed.payload, null, 2);
  renderSummary(parsed, now);
  renderTimes(parsed, now);
  updateVerifyNote(parsed);
  resultEl.hidden = false;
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
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      setCopyStatus(message);
    }).catch(() => {
      fallbackCopy(text);
      setCopyStatus(message);
    });
  } else {
    fallbackCopy(text);
    setCopyStatus(message);
  }
}

async function verifySignature() {
  clearVerifyResult();

  if (!current) {
    verifyResultEl.textContent = 'Paste a valid JWT first.';
    verifyResultEl.className = 'jwt-verify-result is-invalid';
    return;
  }

  const alg = typeof current.header.alg === 'string' ? current.header.alg.trim() : '';
  const hashName = HMAC_HASHES[alg];
  if (!hashName) {
    verifyResultEl.textContent = 'Only HS256, HS384, and HS512 signatures can be checked here.';
    verifyResultEl.className = 'jwt-verify-result is-invalid';
    return;
  }

  if (!current.signatureB64) {
    verifyResultEl.textContent = 'This token has no signature to check.';
    verifyResultEl.className = 'jwt-verify-result is-invalid';
    return;
  }

  const secret = secretEl.value;
  if (!secret) {
    verifyResultEl.textContent = 'Enter the signing secret first.';
    verifyResultEl.className = 'jwt-verify-result is-invalid';
    secretEl.focus();
    return;
  }

  if (!window.crypto || !window.crypto.subtle) {
    verifyResultEl.textContent = 'This browser does not provide Web Crypto, so the signature cannot be checked.';
    verifyResultEl.className = 'jwt-verify-result is-invalid';
    return;
  }

  const token = current;
  verifyBtn.disabled = true;
  verifyResultEl.textContent = 'Checking signature.';
  verifyResultEl.className = 'jwt-verify-result';

  try {
    let signature;
    try {
      signature = base64UrlToBytes(token.signatureB64);
    } catch (error) {
      verifyResultEl.textContent = 'The signature is not valid Base64url.';
      verifyResultEl.className = 'jwt-verify-result is-invalid';
      return;
    }

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: { name: hashName } },
      false,
      ['verify']
    );
    const data = encoder.encode(token.headerB64 + '.' + token.payloadB64);
    const valid = await crypto.subtle.verify('HMAC', key, signature, data);

    if (current !== token) return;
    if (valid) {
      verifyResultEl.textContent = 'Valid signature for ' + alg + '.';
      verifyResultEl.className = 'jwt-verify-result is-valid';
    } else {
      verifyResultEl.textContent = 'Signature does not match this secret.';
      verifyResultEl.className = 'jwt-verify-result is-invalid';
    }
  } catch (error) {
    if (current !== token) return;
    verifyResultEl.textContent = 'Could not check the signature. Make sure the token is complete.';
    verifyResultEl.className = 'jwt-verify-result is-invalid';
  } finally {
    verifyBtn.disabled = false;
  }
}

inputEl.addEventListener('input', update);
secretEl.addEventListener('input', clearVerifyResult);
verifyBtn.addEventListener('click', verifySignature);

copyHeaderBtn.addEventListener('click', () => {
  if (!current) return;
  copyText(JSON.stringify(current.header, null, 2), 'Header copied');
});

copyPayloadBtn.addEventListener('click', () => {
  if (!current) return;
  copyText(JSON.stringify(current.payload, null, 2), 'Payload copied');
});

exampleBtn.addEventListener('click', () => {
  inputEl.value = EXAMPLE_TOKEN;
  secretEl.value = EXAMPLE_SECRET;
  update();
  inputEl.focus();
});

clearBtn.addEventListener('click', () => {
  inputEl.value = '';
  secretEl.value = '';
  update();
  inputEl.focus();
});

update();
