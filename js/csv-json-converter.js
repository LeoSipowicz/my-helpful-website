(function () {
  'use strict';

  const DELIMITERS = { comma: ',', tab: '\t', semicolon: ';', pipe: '|' };

  const csvInput = document.getElementById('csv-input');
  const jsonOutput = document.getElementById('json-output');
  const delimiterSelect = document.getElementById('csv-delimiter');
  const headerCheck = document.getElementById('csv-header');
  const inferCheck = document.getElementById('csv-infer');
  const csvStatus = document.getElementById('csv-status');
  const csvError = document.getElementById('csv-error');
  const csvCopy = document.getElementById('csv-copy');
  const csvDownload = document.getElementById('csv-download');
  const csvSample = document.getElementById('csv-sample');
  const csvClear = document.getElementById('csv-clear');
  const csvFeedback = document.getElementById('csv-feedback');

  const jsonInput = document.getElementById('json-input');
  const csvOutput = document.getElementById('csv-output');
  const jsonHeaderCheck = document.getElementById('json-header');
  const jsonStatus = document.getElementById('json-status');
  const jsonError = document.getElementById('json-error');
  const jsonCopy = document.getElementById('json-copy');
  const jsonDownload = document.getElementById('json-download');
  const jsonSample = document.getElementById('json-sample');
  const jsonClear = document.getElementById('json-clear');
  const jsonFeedback = document.getElementById('json-feedback');

  const modeCsvJson = document.getElementById('mode-csv-json');
  const modeJsonCsv = document.getElementById('mode-json-csv');
  const panelCsvJson = document.getElementById('panel-csv-json');
  const panelJsonCsv = document.getElementById('panel-json-csv');

  function detectDelimiter(text) {
    let best = ',';
    let bestScore = -1;
    Object.keys(DELIMITERS).forEach(function (name) {
      const delim = DELIMITERS[name];
      const counts = [];
      let count = 0;
      let inQuotes = false;
      let lines = 0;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"') {
          if (inQuotes && text[i + 1] === '"') { i++; continue; }
          inQuotes = !inQuotes;
          continue;
        }
        if (inQuotes) continue;
        if (ch === delim) {
          count++;
        } else if (ch === '\n' || ch === '\r') {
          if (ch === '\r' && text[i + 1] === '\n') i++;
          counts.push(count);
          count = 0;
          lines++;
          if (lines >= 50) break;
        }
      }
      counts.push(count);
      if (!counts.length) return;
      const rowsWith = counts.filter(function (c) { return c > 0; }).length;
      if (!rowsWith) return;
      const maxCount = Math.max.apply(null, counts);
      let matching = 0;
      counts.forEach(function (c) { if (c === maxCount) matching++; });
      const consistency = matching / counts.length;
      const score = rowsWith * 10 + consistency * 100 + Math.min(maxCount, 50);
      if (score > bestScore) {
        bestScore = score;
        best = delim;
      }
    });
    return best;
  }

  function parseCsv(text, delimiter) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    let i = 0;

    if (text.charCodeAt(0) === 0xfeff) i = 1;

    while (i < text.length) {
      const ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i++;
          continue;
        }
        field += ch;
        i++;
        continue;
      }

      if (ch === '"') {
        if (field === '') {
          inQuotes = true;
        } else {
          field += ch;
        }
        i++;
        continue;
      }

      if (ch === delimiter) {
        row.push(field);
        field = '';
        i++;
        continue;
      }

      if (ch === '\r' || ch === '\n') {
        row.push(field);
        field = '';
        rows.push(row);
        row = [];
        if (ch === '\r' && text[i + 1] === '\n') {
          i += 2;
        } else {
          i++;
        }
        continue;
      }

      field += ch;
      i++;
    }

    if (inQuotes) {
      throw new Error('A quoted field is never closed. Check for a missing double quote.');
    }

    if (field !== '' || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter(function (r) {
      return r.some(function (cell) { return cell.trim() !== ''; });
    });
  }

  function coerce(value, infer) {
    if (!infer) return value;
    const s = value.trim();
    if (s === '') return '';
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) {
      return Number(s);
    }
    if (/^true$/i.test(s)) return true;
    if (/^false$/i.test(s)) return false;
    if (/^null$/i.test(s)) return null;
    return value;
  }

  function uniqueHeaders(raw) {
    const seen = {};
    return raw.map(function (name, index) {
      let base = name.trim();
      if (base === '') base = 'column_' + (index + 1);
      let candidate = base;
      let n = 2;
      while (Object.prototype.hasOwnProperty.call(seen, candidate)) {
        candidate = base + '_' + n;
        n++;
      }
      seen[candidate] = true;
      return candidate;
    });
  }

  function csvToJson(text, delimiterName, hasHeader, infer) {
    if (!text.trim()) return [];
    const delimiter = delimiterName === 'auto' ? detectDelimiter(text) : DELIMITERS[delimiterName];
    if (!delimiter) throw new Error('Unknown delimiter.');

    let rows = parseCsv(text, delimiter);
    if (!rows.length) return [];

    const width = rows.reduce(function (max, r) { return Math.max(max, r.length); }, 0);

    if (!hasHeader) {
      return rows.map(function (r) {
        const out = [];
        for (let c = 0; c < width; c++) {
          out.push(coerce(r[c] === undefined ? '' : r[c], infer));
        }
        return out;
      });
    }

    const headerRow = rows[0].slice();
    while (headerRow.length < width) headerRow.push('');
    const headers = uniqueHeaders(headerRow);
    const body = rows.slice(1);

    return body.map(function (r) {
      const obj = {};
      for (let c = 0; c < width; c++) {
        obj[headers[c]] = coerce(r[c] === undefined ? '' : r[c], infer);
      }
      return obj;
    });
  }

  function cellToString(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    return JSON.stringify(value);
  }

  function escapeCsv(value) {
    const s = cellToString(value);
    if (/[",\r\n]/.test(s) || /^\s|\s$/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function jsonToCsv(text, includeHeader) {
    if (!text.trim()) return { text: '', rows: 0 };
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error('Invalid JSON: ' + err.message);
    }

    if (data && typeof data === 'object' && !Array.isArray(data)) {
      data = [data];
    }
    if (!Array.isArray(data)) {
      throw new Error('JSON must be an array of rows or a single object.');
    }
    if (!data.length) return { text: '', rows: 0 };

    const objectRows = data.every(function (item) {
      return item !== null && typeof item === 'object' && !Array.isArray(item);
    });

    if (objectRows) {
      const headers = [];
      data.forEach(function (row) {
        Object.keys(row).forEach(function (key) {
          if (headers.indexOf(key) === -1) headers.push(key);
        });
      });
      const lines = [];
      if (includeHeader) {
        lines.push(headers.map(function (h) { return escapeCsv(h); }).join(','));
      }
      data.forEach(function (row) {
        lines.push(headers.map(function (h) { return escapeCsv(row[h]); }).join(','));
      });
      return { text: lines.join('\r\n'), rows: data.length };
    }

    return {
      text: data.map(function (item) {
        const row = Array.isArray(item) ? item : [item];
        return row.map(escapeCsv).join(',');
      }).join('\r\n'),
      rows: data.length
    };
  }

  function showError(el, message) {
    el.textContent = message;
    el.hidden = false;
  }

  function hideError(el) {
    el.textContent = '';
    el.hidden = true;
  }

  function setStatus(el, message) {
    el.textContent = message;
  }

  function countLabel(rows, cols) {
    const r = rows === 1 ? '1 row' : rows + ' rows';
    if (cols === null) return r;
    const c = cols === 1 ? '1 column' : cols + ' columns';
    return r + ', ' + c;
  }

  function convertCsvToJson() {
    hideError(csvError);
    const text = csvInput.value;
    if (!text.trim()) {
      jsonOutput.value = '';
      setStatus(csvStatus, '');
      return;
    }
    try {
      const delimiterName = delimiterSelect.value;
      const parsed = csvToJson(text, delimiterName, headerCheck.checked, inferCheck.checked);
      jsonOutput.value = JSON.stringify(parsed, null, 2);
      let columns = null;
      if (parsed.length) {
        columns = headerCheck.checked
          ? Object.keys(parsed[0]).length
          : (Array.isArray(parsed[0]) ? parsed[0].length : null);
      }
      setStatus(csvStatus, countLabel(parsed.length, columns) + ' converted');
    } catch (err) {
      jsonOutput.value = '';
      setStatus(csvStatus, '');
      showError(csvError, err.message);
    }
  }

  function convertJsonToCsv() {
    hideError(jsonError);
    const text = jsonInput.value;
    if (!text.trim()) {
      csvOutput.value = '';
      setStatus(jsonStatus, '');
      return;
    }
    try {
      const result = jsonToCsv(text, jsonHeaderCheck.checked);
      csvOutput.value = result.text;
      setStatus(jsonStatus, countLabel(result.rows, null) + ' converted');
    } catch (err) {
      csvOutput.value = '';
      setStatus(jsonStatus, '');
      showError(jsonError, err.message);
    }
  }

  let csvTimer = null;
  let jsonTimer = null;

  function scheduleCsv() {
    clearTimeout(csvTimer);
    csvTimer = setTimeout(convertCsvToJson, 150);
  }

  function scheduleJson() {
    clearTimeout(jsonTimer);
    jsonTimer = setTimeout(convertJsonToCsv, 150);
  }

  function copyText(text, feedback) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        flash(feedback);
      }).catch(function () {
        fallbackCopy(text, feedback);
      });
    } else {
      fallbackCopy(text, feedback);
    }
  }

  function fallbackCopy(text, feedback) {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    try {
      document.execCommand('copy');
      flash(feedback);
    } catch (err) {
      // Copy is unavailable; the output textarea can be selected manually.
    }
    document.body.removeChild(helper);
  }

  function flash(feedback) {
    if (!feedback) return;
    feedback.hidden = false;
    setTimeout(function () { feedback.hidden = true; }, 2000);
  }

  function download(filename, text, mime) {
    if (!text) return;
    const blob = new Blob([text], { type: mime + ';charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function switchMode(mode) {
    const isCsv = mode === 'csv';
    modeCsvJson.setAttribute('aria-pressed', isCsv ? 'true' : 'false');
    modeJsonCsv.setAttribute('aria-pressed', isCsv ? 'false' : 'true');
    panelCsvJson.hidden = !isCsv;
    panelJsonCsv.hidden = isCsv;
    if (isCsv) {
      convertCsvToJson();
    } else {
      convertJsonToCsv();
    }
  }

  modeCsvJson.addEventListener('click', function () { switchMode('csv'); });
  modeJsonCsv.addEventListener('click', function () { switchMode('json'); });

  csvInput.addEventListener('input', scheduleCsv);
  delimiterSelect.addEventListener('change', convertCsvToJson);
  headerCheck.addEventListener('change', convertCsvToJson);
  inferCheck.addEventListener('change', convertCsvToJson);

  jsonInput.addEventListener('input', scheduleJson);
  jsonHeaderCheck.addEventListener('change', convertJsonToCsv);

  csvCopy.addEventListener('click', function () { copyText(jsonOutput.value, csvFeedback); });
  csvDownload.addEventListener('click', function () {
    download('data.json', jsonOutput.value, 'application/json');
  });
  csvClear.addEventListener('click', function () {
    csvInput.value = '';
    jsonOutput.value = '';
    setStatus(csvStatus, '');
    hideError(csvError);
    csvInput.focus();
  });
  csvSample.addEventListener('click', function () {
    csvInput.value = 'name,role,city,active,score\nAda Lovelace,Engineer,London,true,98\nGrace Hopper,Admiral,New York,true,95\nAlan Turing,Researcher,Manchester,false,91\n"Katherine Johnson",Mathematician,"Hampton, VA",true,99';
    convertCsvToJson();
  });

  jsonCopy.addEventListener('click', function () { copyText(csvOutput.value, jsonFeedback); });
  jsonDownload.addEventListener('click', function () {
    download('data.csv', csvOutput.value, 'text/csv');
  });
  jsonClear.addEventListener('click', function () {
    jsonInput.value = '';
    csvOutput.value = '';
    setStatus(jsonStatus, '');
    hideError(jsonError);
    jsonInput.focus();
  });
  jsonSample.addEventListener('click', function () {
    jsonInput.value = '[\n  { "name": "Ada Lovelace", "role": "Engineer", "city": "London", "active": true, "score": 98 },\n  { "name": "Grace Hopper", "role": "Admiral", "city": "New York", "active": true, "score": 95 },\n  { "name": "Alan Turing", "role": "Researcher", "city": "Manchester", "active": false, "score": 91 }\n]';
    convertJsonToCsv();
  });

  switchMode('csv');
})();
