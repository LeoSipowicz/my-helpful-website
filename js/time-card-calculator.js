document.addEventListener('DOMContentLoaded', () => {
  const DAYS = [
    { key: 'mon', name: 'Monday' },
    { key: 'tue', name: 'Tuesday' },
    { key: 'wed', name: 'Wednesday' },
    { key: 'thu', name: 'Thursday' },
    { key: 'fri', name: 'Friday' },
    { key: 'sat', name: 'Saturday' },
    { key: 'sun', name: 'Sunday' }
  ];

  const rateInput = document.getElementById('tc-rate');
  const multiplierInput = document.getElementById('tc-multiplier');
  const overtimeCheck = document.getElementById('tc-overtime');
  const errorEl = document.getElementById('tc-error');
  const totalHoursEl = document.getElementById('tc-total-hours');
  const regularHoursEl = document.getElementById('tc-regular-hours');
  const overtimeHoursEl = document.getElementById('tc-ot-hours');
  const payEl = document.getElementById('tc-pay');
  const payLine = document.getElementById('tc-pay-line');
  const payNote = document.getElementById('tc-pay-note');
  const copyBtn = document.getElementById('tc-copy');
  const copyFeedback = document.getElementById('tc-copy-feedback');
  const exampleBtn = document.getElementById('tc-example');
  const clearBtn = document.getElementById('tc-clear');

  const rows = DAYS.map(day => ({
    day,
    start: document.getElementById('tc-' + day.key + '-start'),
    end: document.getElementById('tc-' + day.key + '-end'),
    breakInput: document.getElementById('tc-' + day.key + '-break'),
    hours: document.getElementById('tc-' + day.key + '-hours')
  }));

  let summaryText = '';

  function formatHours(hours) {
    const rounded = Math.round(hours * 100) / 100;
    if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
      return String(Math.round(rounded));
    }
    return rounded.toFixed(2).replace(/0$/, '');
  }

  function formatMoney(value) {
    return '$' + value.toFixed(2);
  }

  function hoursLabel(value) {
    return formatHours(value) + (Math.abs(value - 1) < 1e-9 ? ' hour' : ' hours');
  }

  function parseTime(value) {
    if (!value) return null;
    const parts = value.split(':');
    if (parts.length < 2) return null;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
      return null;
    }
    return h * 60 + m;
  }

  function setPayState(value, isSmall) {
    payEl.textContent = value;
    payEl.classList.toggle('tc-small', isSmall);
  }

  function compute() {
    const dayErrors = [];
    const dayResults = [];
    let totalMinutes = 0;

    rows.forEach(row => {
      const startMin = parseTime(row.start.value);
      const endMin = parseTime(row.end.value);
      row.hours.classList.remove('tc-has-hours');

      if (startMin === null || endMin === null) {
        row.hours.textContent = '0 h';
        return;
      }

      if (startMin === endMin) {
        dayErrors.push(row.day.name + ': start and end times are the same.');
        row.hours.textContent = '0 h';
        return;
      }

      let span = endMin - startMin;
      if (span < 0) span += 1440;

      const breakRaw = row.breakInput.value.trim();
      let breakMin = 0;
      if (breakRaw !== '') {
        breakMin = Number(breakRaw);
        if (!Number.isFinite(breakMin) || breakMin < 0) {
          dayErrors.push(row.day.name + ': enter 0 or more minutes for the unpaid break.');
          row.hours.textContent = '0 h';
          return;
        }
      }

      if (breakMin > span) {
        dayErrors.push(row.day.name + ': the unpaid break is longer than the shift.');
        row.hours.textContent = '0 h';
        return;
      }

      const worked = span - breakMin;
      totalMinutes += worked;
      row.hours.textContent = formatHours(worked / 60) + ' h';
      if (worked > 0) row.hours.classList.add('tc-has-hours');

      dayResults.push({
        name: row.day.name,
        start: row.start.value,
        end: row.end.value,
        breakMin,
        worked
      });
    });

    const settingErrors = [];
    const overtimeOn = overtimeCheck.checked;

    let multiplier = 1.5;
    let multiplierValid = true;
    if (overtimeOn) {
      const raw = multiplierInput.value.trim();
      if (raw === '') {
        multiplierValid = false;
      } else {
        multiplier = Number(raw);
        if (!Number.isFinite(multiplier) || multiplier < 1) {
          multiplierValid = false;
        }
      }
      if (!multiplierValid) {
        settingErrors.push('Overtime multiplier must be 1 or more.');
      }
    }

    const rateRaw = rateInput.value.trim();
    let rate = null;
    let rateValid = true;
    if (rateRaw !== '') {
      rate = Number(rateRaw);
      if (!Number.isFinite(rate) || rate < 0) {
        rateValid = false;
        settingErrors.push('Hourly rate must be 0 or more.');
      }
    }

    const totalHours = totalMinutes / 60;
    let regularHours = totalHours;
    let overtimeHours = 0;
    if (overtimeOn && totalHours > 40) {
      overtimeHours = totalHours - 40;
      regularHours = 40;
    }

    totalHoursEl.textContent = formatHours(totalHours);
    regularHoursEl.textContent = formatHours(regularHours);
    overtimeHoursEl.textContent = formatHours(overtimeHours);

    let pay = null;
    payLine.hidden = true;
    payLine.textContent = '';

    if (rate === null) {
      setPayState('Add rate', true);
      payNote.hidden = false;
      payNote.textContent = 'Enter an hourly rate to estimate gross pay.';
    } else if (!rateValid || !multiplierValid) {
      setPayState('Check inputs', true);
      payNote.hidden = true;
    } else {
      pay = regularHours * rate + overtimeHours * rate * multiplier;
      setPayState(formatMoney(pay), false);
      payNote.hidden = true;
      let line = hoursLabel(regularHours) + ' x ' + formatMoney(rate);
      if (overtimeHours > 0) {
        line += ' + ' + hoursLabel(overtimeHours) + ' x ' + formatMoney(rate * multiplier);
      }
      line += ' = ' + formatMoney(pay);
      payLine.textContent = line;
      payLine.hidden = false;
    }

    const allErrors = dayErrors.concat(settingErrors);
    if (allErrors.length) {
      errorEl.textContent = allErrors.join(' ');
      errorEl.hidden = false;
    } else {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }

    const lines = ['Time card summary'];
    lines.push('Total hours: ' + formatHours(totalHours));
    lines.push('Regular hours: ' + formatHours(regularHours));
    lines.push('Overtime hours: ' + formatHours(overtimeHours));
    if (pay !== null) {
      lines.push('Estimated gross pay: ' + formatMoney(pay));
    }
    const workedDays = dayResults.filter(day => day.worked > 0);
    if (workedDays.length) {
      lines.push('');
      workedDays.forEach(day => {
        let line = day.name + ': ' + formatHours(day.worked / 60) + ' h ('
          + day.start + ' to ' + day.end;
        if (day.breakMin > 0) {
          line += ', ' + formatHours(day.breakMin) + ' min break';
        }
        line += ')';
        lines.push(line);
      });
    }

    summaryText = totalMinutes > 0 ? lines.join('\n') : '';
    copyBtn.disabled = totalMinutes <= 0;
  }

  function updateOvertimeField() {
    multiplierInput.disabled = !overtimeCheck.checked;
  }

  rows.forEach(row => {
    [row.start, row.end, row.breakInput].forEach(input => {
      input.addEventListener('input', compute);
      input.addEventListener('change', compute);
    });
  });

  rateInput.addEventListener('input', compute);
  rateInput.addEventListener('change', compute);
  multiplierInput.addEventListener('input', compute);
  multiplierInput.addEventListener('change', compute);
  overtimeCheck.addEventListener('change', () => {
    updateOvertimeField();
    compute();
  });

  exampleBtn.addEventListener('click', () => {
    const schedule = {
      mon: ['09:00', '17:30', '30'],
      tue: ['09:00', '17:30', '30'],
      wed: ['09:00', '17:30', '30'],
      thu: ['09:00', '17:30', '30'],
      fri: ['09:00', '18:30', '30'],
      sat: ['', '', '0'],
      sun: ['', '', '0']
    };
    rateInput.value = '20';
    multiplierInput.value = '1.5';
    overtimeCheck.checked = true;
    rows.forEach(row => {
      const values = schedule[row.day.key];
      row.start.value = values[0];
      row.end.value = values[1];
      row.breakInput.value = values[2];
    });
    updateOvertimeField();
    compute();
  });

  clearBtn.addEventListener('click', () => {
    rateInput.value = '';
    multiplierInput.value = '1.5';
    overtimeCheck.checked = true;
    rows.forEach(row => {
      row.start.value = '';
      row.end.value = '';
      row.breakInput.value = '0';
    });
    updateOvertimeField();
    compute();
  });

  copyBtn.addEventListener('click', () => {
    if (!summaryText) return;
    navigator.clipboard.writeText(summaryText).then(() => {
      copyFeedback.style.display = '';
      setTimeout(() => { copyFeedback.style.display = 'none'; }, 2000);
    }).catch(() => {});
  });

  updateOvertimeField();
  compute();
});
