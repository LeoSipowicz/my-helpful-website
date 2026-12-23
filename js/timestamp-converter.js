const tsInput = document.getElementById('ts-input');
const tsUnit = document.getElementById('ts-unit');
const tsDateOutput = document.getElementById('ts-date-output');
const tsDateLocal = document.getElementById('ts-date-local');
const tsDateUtc = document.getElementById('ts-date-utc');
const tsDateIso = document.getElementById('ts-date-iso');
const tsDateUnit = document.getElementById('ts-date-unit');
const tsDateError = document.getElementById('ts-date-error');
const yearInput = document.getElementById('year-input');
const monthInput = document.getElementById('month-input');
const dayInput = document.getElementById('day-input');
const hourInput = document.getElementById('hour-input');
const minuteInput = document.getElementById('minute-input');
const secondInput = document.getElementById('second-input');
const dateTsOutputSeconds = document.getElementById('date-ts-output-seconds');
const dateTsOutputMs = document.getElementById('date-ts-output-ms');
const dateTsOutputIso = document.getElementById('date-ts-output-iso');
const dateTsError = document.getElementById('date-ts-error');
const copyUtcBtn = document.getElementById('copy-utc-btn');
const copyLocalBtn = document.getElementById('copy-local-btn');
const copyIsoBtn = document.getElementById('copy-iso-btn');
const copyTsOutputBtn = document.getElementById('copy-ts-output-btn');
const copyDateIsoBtn = document.getElementById('copy-date-iso-btn');
const setNowBtn = document.getElementById('set-now-btn');
const setTodayBtn = document.getElementById('set-today-btn');
const utcFeedback = document.getElementById('utc-feedback');
const localFeedback = document.getElementById('local-feedback');
const isoFeedback = document.getElementById('iso-feedback');
const tsOutputFeedback = document.getElementById('ts-output-feedback');
const dateIsoFeedback = document.getElementById('date-iso-feedback');
const presetButtons = document.querySelectorAll('[data-ts-preset]');

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const MS_THRESHOLD = 1e11;

function pad(n) {
  return String(n).padStart(2, '0');
}

function formatLocal(d) {
  return String(d.getFullYear()).padStart(4, '0') + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
    ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

function formatUtc(d) {
  return String(d.getUTCFullYear()).padStart(4, '0') + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
    ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
}

function updateNow() {
  const now = new Date();
  document.getElementById('now-seconds').textContent = Math.floor(now.getTime() / 1000);
  document.getElementById('now-ms').textContent = now.getTime();
  document.getElementById('now-utc').textContent = formatUtc(now);
  document.getElementById('now-local').textContent = formatLocal(now);
}

function clearTimestampOutput() {
  tsDateLocal.textContent = '';
  tsDateUtc.textContent = '';
  tsDateIso.textContent = '';
  tsDateUnit.textContent = '';
  tsDateOutput.style.display = 'none';
}

function showTsError(message) {
  clearTimestampOutput();
  tsDateError.textContent = message;
  tsDateError.style.display = 'block';
}

function hideTsError() {
  tsDateError.textContent = '';
  tsDateError.style.display = 'none';
}

function resolveUnit(num) {
  const choice = tsUnit.value;
  if (choice === 's' || choice === 'ms') return choice;
  return Math.abs(num) >= MS_THRESHOLD ? 'ms' : 's';
}

function timestampToDate() {
  const val = tsInput.value.trim();
  if (val === '') {
    hideTsError();
    clearTimestampOutput();
    return;
  }
  if (!/^[+-]?\d+(\.\d+)?$/.test(val)) {
    showTsError('Enter a Unix timestamp using digits, such as 1719446400.');
    return;
  }
  const num = Number(val);
  if (!isFinite(num)) {
    showTsError('That timestamp is outside the range of dates this browser can display.');
    return;
  }
  const mode = resolveUnit(num);
  const ms = mode === 'ms' ? num : num * 1000;
  const d = new Date(ms);
  if (isNaN(d.getTime())) {
    showTsError('That timestamp is outside the range of dates this browser can display.');
    return;
  }
  hideTsError();
  tsDateLocal.textContent = formatLocal(d);
  tsDateUtc.textContent = formatUtc(d);
  tsDateIso.textContent = d.toISOString();
  tsDateUnit.textContent = mode === 'ms' ? 'milliseconds' : 'seconds';
  tsDateOutput.style.display = 'block';
}

function clearDateOutput() {
  dateTsOutputSeconds.textContent = '';
  dateTsOutputMs.textContent = '';
  dateTsOutputIso.textContent = '';
}

function showDateError(message) {
  clearDateOutput();
  dateTsError.textContent = message;
  dateTsError.style.display = 'block';
}

function hideDateError() {
  dateTsError.textContent = '';
  dateTsError.style.display = 'none';
}

function parseField(input, fallback) {
  const raw = input.value.trim();
  if (raw === '') return fallback;
  if (!/^-?\d+$/.test(raw)) return NaN;
  return Number(raw);
}

function dateToTimestamp() {
  if (yearInput.value.trim() === '' || monthInput.value.trim() === '' || dayInput.value.trim() === '') {
    hideDateError();
    clearDateOutput();
    return;
  }

  const y = parseField(yearInput, NaN);
  const m = parseField(monthInput, NaN);
  const d = parseField(dayInput, NaN);
  const h = parseField(hourInput, 0);
  const min = parseField(minuteInput, 0);
  const s = parseField(secondInput, 0);

  if ([y, m, d, h, min, s].some(function(value) { return isNaN(value); })) {
    showDateError('Enter whole numbers for each date and time field.');
    return;
  }
  if (y < MIN_YEAR || y > MAX_YEAR) {
    showDateError('Enter a year between ' + MIN_YEAR + ' and ' + MAX_YEAR + '.');
    return;
  }
  if (m < 1 || m > 12) {
    showDateError('Enter a month from 1 to 12.');
    return;
  }
  if (d < 1 || d > 31) {
    showDateError('Enter a day from 1 to 31.');
    return;
  }
  if (h < 0 || h > 23) {
    showDateError('Enter an hour from 0 to 23.');
    return;
  }
  if (min < 0 || min > 59) {
    showDateError('Enter minutes from 0 to 59.');
    return;
  }
  if (s < 0 || s > 59) {
    showDateError('Enter seconds from 0 to 59.');
    return;
  }

  const date = new Date(y, m - 1, d, h, min, s);
  if (isNaN(date.getTime())) {
    showDateError('That date cannot be converted.');
    return;
  }
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d ||
      date.getHours() !== h || date.getMinutes() !== min || date.getSeconds() !== s) {
    showDateError('That date and time does not exist. Check the fields you entered.');
    return;
  }

  hideDateError();
  dateTsOutputSeconds.textContent = Math.floor(date.getTime() / 1000);
  dateTsOutputMs.textContent = date.getTime();
  dateTsOutputIso.textContent = date.toISOString();
}

function setNow() {
  const now = new Date();
  yearInput.value = now.getFullYear();
  monthInput.value = now.getMonth() + 1;
  dayInput.value = now.getDate();
  hourInput.value = now.getHours();
  minuteInput.value = now.getMinutes();
  secondInput.value = now.getSeconds();
  dateToTimestamp();
}

function setToday() {
  const now = new Date();
  yearInput.value = now.getFullYear();
  monthInput.value = now.getMonth() + 1;
  dayInput.value = now.getDate();
  hourInput.value = 0;
  minuteInput.value = 0;
  secondInput.value = 0;
  dateToTimestamp();
}

function showFeedback(el) {
  el.style.display = '';
  setTimeout(function() { el.style.display = 'none'; }, 2000);
}

function copyValue(text, feedbackEl) {
  const value = text.trim();
  if (!value) return;
  if (!navigator.clipboard || !navigator.clipboard.writeText) return;
  navigator.clipboard.writeText(value).then(function() {
    showFeedback(feedbackEl);
  }).catch(function() {});
}

updateNow();
setInterval(updateNow, 1000);
setNow();

tsInput.addEventListener('input', timestampToDate);
tsUnit.addEventListener('change', timestampToDate);

presetButtons.forEach(function(btn) {
  btn.addEventListener('click', function() {
    const preset = btn.getAttribute('data-ts-preset');
    if (preset === 'now') {
      tsInput.value = String(Math.floor(Date.now() / 1000));
    } else {
      tsInput.value = preset;
    }
    tsUnit.value = 's';
    timestampToDate();
  });
});

yearInput.addEventListener('input', dateToTimestamp);
monthInput.addEventListener('input', dateToTimestamp);
dayInput.addEventListener('input', dateToTimestamp);
hourInput.addEventListener('input', dateToTimestamp);
minuteInput.addEventListener('input', dateToTimestamp);
secondInput.addEventListener('input', dateToTimestamp);

copyUtcBtn.addEventListener('click', function() {
  copyValue(tsDateUtc.textContent, utcFeedback);
});

copyLocalBtn.addEventListener('click', function() {
  copyValue(tsDateLocal.textContent, localFeedback);
});

copyIsoBtn.addEventListener('click', function() {
  copyValue(tsDateIso.textContent, isoFeedback);
});

copyTsOutputBtn.addEventListener('click', function() {
  copyValue(dateTsOutputSeconds.textContent, tsOutputFeedback);
});

copyDateIsoBtn.addEventListener('click', function() {
  copyValue(dateTsOutputIso.textContent, dateIsoFeedback);
});

setNowBtn.addEventListener('click', setNow);
setTodayBtn.addEventListener('click', setToday);
