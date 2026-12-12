document.addEventListener('DOMContentLoaded', () => {
  const billInput = document.getElementById('bill-amount');
  const currencySelect = document.getElementById('currency');
  const modeButtons = document.querySelectorAll('.mode-btn');
  const percentInput = document.getElementById('tip-percent');
  const percentRow = document.getElementById('percent-row');
  const presetsWrap = document.getElementById('tip-presets');
  const presetButtons = document.querySelectorAll('.preset-btn');
  const amountInput = document.getElementById('tip-amount');
  const amountRow = document.getElementById('amount-row');
  const splitInput = document.getElementById('split-count');
  const roundUpInput = document.getElementById('round-up');
  const errorMsg = document.getElementById('error-msg');
  const resultBlock = document.getElementById('result-block');
  const tipValue = document.getElementById('tip-value');
  const totalValue = document.getElementById('total-value');
  const perPersonValue = document.getElementById('per-person-value');
  const perPersonTip = document.getElementById('per-person-tip');
  const resultSentence = document.getElementById('result-sentence');
  const copyBtn = document.getElementById('copy-btn');
  const copyFeedback = document.getElementById('copy-feedback');

  let mode = 'percent';
  let lastSummary = '';

  function formatMoney(value) {
    const currency = currencySelect.value;
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(value);
    } catch (err) {
      return value.toFixed(2);
    }
  }

  function showError(message) {
    errorMsg.textContent = message;
    errorMsg.style.display = 'block';
    resultBlock.style.display = 'none';
    lastSummary = '';
  }

  function clearError() {
    errorMsg.textContent = '';
    errorMsg.style.display = 'none';
  }

  function setMode(next, keepPercent) {
    mode = next;
    modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === next);
    });
    presetButtons.forEach((btn) => {
      btn.classList.toggle('active', next === 'percent' && btn.dataset.preset === percentInput.value.trim());
    });
    if (next === 'percent') {
      percentRow.style.display = '';
      presetsWrap.style.display = '';
      amountRow.style.display = 'none';
      if (keepPercent) percentInput.focus();
    } else {
      if (amountInput.value.trim() === '') {
        const bill = parseNumericInput(billInput.value);
        const percent = parseNumericInput(percentInput.value);
        if (isFinite(bill) && isFinite(percent)) {
          amountInput.value = parseFloat((bill * percent / 100).toFixed(2)).toString();
        }
      }
      percentRow.style.display = 'none';
      presetsWrap.style.display = 'none';
      amountRow.style.display = '';
    }
    compute();
  }

  function compute() {
    const billText = billInput.value.trim();
    if (billText === '') {
      showError('Enter a bill amount.');
      return;
    }
    const bill = parseNumericInput(billText);
    if (!isFinite(bill) || bill < 0) {
      showError('Enter a valid bill amount of zero or more.');
      return;
    }

    let tip;
    let percent = null;
    if (mode === 'percent') {
      const percentText = percentInput.value.trim();
      if (percentText === '') {
        showError('Enter a tip percentage.');
        return;
      }
      percent = parseNumericInput(percentText);
      if (!isFinite(percent) || percent < 0) {
        showError('Enter a valid tip percentage of zero or more.');
        return;
      }
      tip = bill * percent / 100;
    } else {
      const amountText = amountInput.value.trim();
      if (amountText === '') {
        showError('Enter a tip amount.');
        return;
      }
      tip = parseNumericInput(amountText);
      if (!isFinite(tip) || tip < 0) {
        showError('Enter a valid tip amount of zero or more.');
        return;
      }
    }

    const rawPeople = splitInput.value.trim();
    if (rawPeople === '') {
      showError('Enter how many people are splitting the bill.');
      return;
    }
    const people = parseNumericInput(rawPeople);
    if (!isFinite(people) || people < 1 || !Number.isInteger(people)) {
      showError('Enter a whole number of people (1 or more).');
      return;
    }

    let total = bill + tip;
    let rounded = false;
    if (roundUpInput.checked) {
      const nextTotal = Math.ceil(total);
      rounded = nextTotal !== total;
      total = nextTotal;
      tip = total - bill;
    }

    const perPerson = total / people;
    const tipPerPerson = tip / people;

    const tipText = formatMoney(tip);
    const totalText = formatMoney(total);
    const perPersonText = formatMoney(perPerson);
    const tipPerPersonText = formatMoney(tipPerPerson);

    tipValue.textContent = tipText;
    totalValue.textContent = totalText;
    perPersonValue.textContent = perPersonText;
    perPersonTip.textContent = tipPerPersonText;

    const percentNote = rounded ? ' (rounded up)' : (percent === null ? '' : ' (' + percent + '%)');
    if (people === 1) {
      resultSentence.textContent = 'A ' + tipText + ' tip brings the total to ' + totalText + '.';
    } else {
      resultSentence.textContent = people + ' people pay ' + perPersonText + ' each, which includes ' + tipPerPersonText + ' of tip per person.';
    }

    lastSummary = 'Bill: ' + formatMoney(bill) + '\n' +
      'Tip' + percentNote + ': ' + tipText + '\n' +
      'Total: ' + totalText + '\n' +
      (people === 1 ? 'Per person: ' + perPersonText : 'Each of ' + people + ' people: ' + perPersonText);

    clearError();
    resultBlock.style.display = 'block';
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode, true));
  });

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      percentInput.value = btn.dataset.preset;
      setMode('percent', true);
    });
  });

  billInput.addEventListener('input', compute);
  percentInput.addEventListener('input', () => {
    presetButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === percentInput.value.trim());
    });
    compute();
  });
  amountInput.addEventListener('input', compute);
  splitInput.addEventListener('input', compute);
  roundUpInput.addEventListener('change', compute);
  currencySelect.addEventListener('change', compute);

  copyBtn.addEventListener('click', () => {
    if (!lastSummary) return;
    navigator.clipboard.writeText(lastSummary).then(() => {
      copyFeedback.style.display = '';
      setTimeout(() => {
        copyFeedback.style.display = 'none';
      }, 2000);
    }).catch(() => {});
  });

  setMode('percent', false);
});
