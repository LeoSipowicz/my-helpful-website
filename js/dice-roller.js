(function () {
  'use strict';

  const SIDES = [4, 6, 8, 10, 12, 20, 100];
  const MAX_DICE = 30;
  const MAX_HISTORY = 50;
  const MAX_MODIFIER = 100;

  const addButtons = document.querySelectorAll('.dr-die-btn');
  const poolEl = document.getElementById('dr-pool');
  const clearDiceBtn = document.getElementById('dr-clear-dice');
  const poolNote = document.getElementById('dr-pool-note');
  const presets = document.querySelectorAll('.dr-preset');
  const modifierInput = document.getElementById('dr-modifier');
  const dropCheckbox = document.getElementById('dr-drop-lowest');
  const summaryEl = document.getElementById('dr-summary');
  const rollBtn = document.getElementById('dr-roll');
  const resultEl = document.getElementById('dr-result');
  const stateEl = document.getElementById('dr-state');
  const totalEl = document.getElementById('dr-total');
  const formulaEl = document.getElementById('dr-formula');
  const breakdownEl = document.getElementById('dr-breakdown');
  const errorEl = document.getElementById('dr-error');
  const copyBtn = document.getElementById('dr-copy');
  const copyFeedback = document.getElementById('dr-copy-feedback');
  const historyEl = document.getElementById('dr-history');
  const clearHistoryBtn = document.getElementById('dr-clear-history');

  let dice = [20];
  let history = [];
  let lastRoll = null;

  function rollDie(sides) {
    const range = 4294967296;
    const limit = range - (range % sides);
    const buffer = new Uint32Array(1);
    let value;
    do {
      crypto.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return (value % sides) + 1;
  }

  function countDice(list) {
    const counts = {};
    list.forEach(function (sides) {
      counts[sides] = (counts[sides] || 0) + 1;
    });
    return counts;
  }

  function diceNotation(list) {
    const counts = countDice(list);
    return SIDES.filter(function (sides) { return counts[sides]; })
      .map(function (sides) { return counts[sides] + 'd' + sides; })
      .join(' + ');
  }

  function formatFormula(list, mod, drop) {
    const base = diceNotation(list);
    if (!base) return '';
    let text = base;
    if (drop) text += ' drop lowest';
    if (mod > 0) text += ' + ' + mod;
    else if (mod < 0) text += ' - ' + Math.abs(mod);
    return text;
  }

  function readModifier() {
    const text = modifierInput.value.trim();
    if (text === '') return { value: 0, error: null };
    if (!/^[+-]?\d+$/.test(text)) {
      return { value: null, error: 'Modifier must be a whole number.' };
    }
    const value = Number(text);
    if (!Number.isFinite(value) || value < -MAX_MODIFIER || value > MAX_MODIFIER) {
      return { value: null, error: 'Modifier must be between -' + MAX_MODIFIER + ' and ' + MAX_MODIFIER + '.' };
    }
    return { value: value, error: null };
  }

  function currentSettings() {
    const modInfo = readModifier();
    return {
      mod: modInfo.error ? 0 : modInfo.value,
      modError: modInfo.error,
      drop: dropCheckbox.checked && dice.length >= 2
    };
  }

  function updatePresetState() {
    const settings = currentSettings();
    const sorted = dice.slice().sort(function (a, b) { return a - b; }).join(',');
    presets.forEach(function (button) {
      const presetDice = button.dataset.dice.split(',').map(Number).sort(function (a, b) { return a - b; }).join(',');
      const presetMod = Number(button.dataset.mod || 0);
      const presetDrop = button.dataset.drop === 'true';
      const active = sorted === presetDice && settings.mod === presetMod && dropCheckbox.checked === presetDrop;
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderSummary() {
    if (!dice.length) {
      summaryEl.textContent = 'Add at least one die to roll.';
      return;
    }
    const settings = currentSettings();
    summaryEl.textContent = 'Current roll: ' + formatFormula(dice, settings.mod, settings.drop);
  }

  function renderPool() {
    poolEl.textContent = '';
    const counts = countDice(dice);
    if (!dice.length) {
      const empty = document.createElement('span');
      empty.className = 'dr-pool-empty';
      empty.textContent = 'No dice selected.';
      poolEl.appendChild(empty);
    } else {
      SIDES.forEach(function (sides) {
        const count = counts[sides];
        if (!count) return;
        const group = document.createElement('span');
        group.className = 'dr-group';

        const label = document.createElement('span');
        label.className = 'dr-group-count';
        label.textContent = count + 'd' + sides;

        const minus = document.createElement('button');
        minus.type = 'button';
        minus.className = 'dr-step';
        minus.dataset.side = String(sides);
        minus.dataset.step = 'minus';
        minus.textContent = '\u2212';
        minus.setAttribute('aria-label', 'Remove one d' + sides);
        minus.addEventListener('click', function () {
          const index = dice.indexOf(sides);
          if (index !== -1) dice.splice(index, 1);
          clearError();
          refreshBuilder(sides, 'minus');
        });

        const plus = document.createElement('button');
        plus.type = 'button';
        plus.className = 'dr-step';
        plus.dataset.side = String(sides);
        plus.dataset.step = 'plus';
        plus.textContent = '+';
        plus.setAttribute('aria-label', 'Add one d' + sides);
        plus.disabled = dice.length >= MAX_DICE;
        plus.addEventListener('click', function () {
          if (dice.length >= MAX_DICE) return;
          dice.push(sides);
          clearError();
          refreshBuilder(sides, 'plus');
        });

        group.append(label, minus, plus);
        poolEl.appendChild(group);
      });
    }

    const atLimit = dice.length >= MAX_DICE;
    addButtons.forEach(function (button) { button.disabled = atLimit; });
    clearDiceBtn.disabled = !dice.length;
    poolNote.hidden = !atLimit;
    renderSummary();
    updatePresetState();
  }

  function refreshBuilder(focusSide, focusStep) {
    renderPool();
    if (!focusSide) return;
    const target = poolEl.querySelector('button[data-side="' + focusSide + '"][data-step="' + focusStep + '"]');
    if (target && !target.disabled) {
      target.focus();
      return;
    }
    addButtons.forEach(function (button) {
      if (Number(button.dataset.sides) === focusSide && !button.disabled) button.focus();
    });
  }

  function clearError() {
    errorEl.hidden = true;
    errorEl.textContent = '';
    if (resultEl.dataset.state === 'error') {
      resultEl.dataset.state = 'idle';
      stateEl.textContent = 'Ready';
      totalEl.textContent = 'Set your dice and roll';
      formulaEl.textContent = '';
      breakdownEl.textContent = '';
    }
  }

  function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    resultEl.dataset.state = 'error';
    stateEl.textContent = 'Check your dice';
    totalEl.textContent = 'No roll made';
    formulaEl.textContent = '';
    breakdownEl.textContent = '';
  }

  function detailText(entry) {
    const parts = entry.rolls.map(function (roll) {
      return roll.value + (roll.dropped ? ' (dropped)' : '');
    });
    let text = parts.join(', ');
    if (entry.mod > 0) text += ' + ' + entry.mod;
    else if (entry.mod < 0) text += ' - ' + Math.abs(entry.mod);
    return text;
  }

  function makeChip(sides, value, dropped) {
    const chip = document.createElement('span');
    chip.className = 'dr-chip' + (dropped ? ' dr-dropped' : '');
    const side = document.createElement('span');
    side.className = 'dr-chip-side';
    side.textContent = 'd' + sides;
    const val = document.createElement('span');
    val.className = 'dr-chip-val';
    val.textContent = String(value);
    chip.append(side, val);
    if (dropped) {
      chip.title = 'Dropped as the lowest die';
      chip.setAttribute('aria-label', 'd' + sides + ' rolled ' + value + ', dropped as the lowest die');
    } else {
      chip.setAttribute('aria-label', 'd' + sides + ' rolled ' + value);
    }
    return chip;
  }

  function renderResult(entry, animate) {
    errorEl.hidden = true;
    errorEl.textContent = '';
    resultEl.dataset.state = 'rolled';
    stateEl.textContent = entry.drop ? 'Rolled, dropped lowest' : 'Rolled';
    totalEl.textContent = String(entry.total);
    formulaEl.textContent = entry.formula;
    breakdownEl.textContent = '';

    entry.rolls.forEach(function (roll) {
      breakdownEl.appendChild(makeChip(roll.sides, roll.value, roll.dropped));
    });
    if (entry.mod !== 0) {
      const modChip = document.createElement('span');
      modChip.className = 'dr-chip dr-mod';
      const modLabel = document.createElement('span');
      modLabel.className = 'dr-chip-side';
      modLabel.textContent = 'mod';
      const modVal = document.createElement('span');
      modVal.className = 'dr-chip-val';
      modVal.textContent = (entry.mod > 0 ? '+' : '-') + Math.abs(entry.mod);
      modChip.append(modLabel, modVal);
      modChip.setAttribute('aria-label', 'Modifier ' + (entry.mod > 0 ? 'plus ' : 'minus ') + Math.abs(entry.mod));
      breakdownEl.appendChild(modChip);
    }

    if (animate) {
      totalEl.classList.remove('dr-pop');
      void totalEl.offsetWidth;
      totalEl.classList.add('dr-pop');
    }
  }

  function renderHistory() {
    historyEl.textContent = '';
    if (!history.length) {
      const empty = document.createElement('li');
      empty.className = 'dr-history-empty';
      empty.textContent = 'No rolls yet.';
      historyEl.appendChild(empty);
      clearHistoryBtn.disabled = true;
      return;
    }
    clearHistoryBtn.disabled = false;
    history.forEach(function (entry) {
      const item = document.createElement('li');
      item.className = 'dr-history-item';

      const total = document.createElement('span');
      total.className = 'dr-history-total';
      total.textContent = String(entry.total);

      const body = document.createElement('span');
      body.className = 'dr-history-body';

      const formula = document.createElement('span');
      formula.className = 'dr-history-formula';
      formula.textContent = entry.formula;

      const detail = document.createElement('span');
      detail.className = 'dr-history-detail';
      detail.textContent = detailText(entry);

      body.append(formula, detail);
      item.append(total, body);
      historyEl.appendChild(item);
    });
  }

  function doRoll() {
    if (!dice.length) {
      showError('Add at least one die to roll.');
      return;
    }
    const modInfo = readModifier();
    if (modInfo.error) {
      showError(modInfo.error);
      return;
    }

    const mod = modInfo.value;
    const drop = dropCheckbox.checked && dice.length >= 2;
    const rolls = dice.map(function (sides) {
      return { sides: sides, value: rollDie(sides), dropped: false };
    });

    if (drop) {
      let lowest = Infinity;
      let lowestIndex = -1;
      rolls.forEach(function (roll, index) {
        if (roll.value < lowest) {
          lowest = roll.value;
          lowestIndex = index;
        }
      });
      if (lowestIndex !== -1) rolls[lowestIndex].dropped = true;
    }

    let sum = 0;
    rolls.forEach(function (roll) {
      if (!roll.dropped) sum += roll.value;
    });

    const entry = {
      total: sum + mod,
      formula: formatFormula(dice, mod, drop),
      rolls: rolls,
      mod: mod,
      drop: drop
    };

    lastRoll = entry;
    history.unshift(entry);
    if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;

    renderResult(entry, true);
    renderHistory();
    copyBtn.disabled = false;
  }

  function copyWithFeedback(text, feedback) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    navigator.clipboard.writeText(text).then(function () {
      feedback.textContent = 'Copied!';
      feedback.style.display = '';
      window.clearTimeout(feedback._timer);
      feedback._timer = window.setTimeout(function () {
        feedback.style.display = 'none';
      }, 2000);
    }).catch(function () {});
  }

  addButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      if (dice.length >= MAX_DICE) return;
      dice.push(Number(button.dataset.sides));
      clearError();
      refreshBuilder();
    });
  });

  presets.forEach(function (button) {
    button.addEventListener('click', function () {
      dice = button.dataset.dice.split(',').map(Number);
      modifierInput.value = button.dataset.mod || '0';
      dropCheckbox.checked = button.dataset.drop === 'true';
      clearError();
      refreshBuilder();
    });
  });

  clearDiceBtn.addEventListener('click', function () {
    dice = [];
    clearError();
    refreshBuilder();
  });

  dropCheckbox.addEventListener('change', function () {
    clearError();
    refreshBuilder();
  });

  modifierInput.addEventListener('input', function () {
    clearError();
    renderSummary();
    updatePresetState();
  });

  modifierInput.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      doRoll();
    }
  });

  rollBtn.addEventListener('click', doRoll);

  copyBtn.addEventListener('click', function () {
    if (!lastRoll) return;
    const text = lastRoll.formula + ' = ' + lastRoll.total + '\nRolls: ' + detailText(lastRoll);
    copyWithFeedback(text, copyFeedback);
  });

  clearHistoryBtn.addEventListener('click', function () {
    history = [];
    renderHistory();
  });

  renderPool();
  renderHistory();
})();
