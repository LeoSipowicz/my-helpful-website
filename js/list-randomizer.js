const inputList = document.getElementById('input-list');
const resultDisplay = document.getElementById('result-display');
const resultList = document.getElementById('result-list');
const pickBtn = document.getElementById('pick-btn');
const pickMultipleBtn = document.getElementById('pick-multiple-btn');
const shuffleBtn = document.getElementById('shuffle-btn');
const clearBtn = document.getElementById('clear-btn');
const loadExampleBtn = document.getElementById('load-example-btn');
const copyBtn = document.getElementById('copy-btn');
const copyFeedback = document.getElementById('copy-feedback');
const pickCountInput = document.getElementById('pick-count-input');
const itemCount = document.getElementById('item-count');
const removePickedCheck = document.getElementById('remove-picked');
const historyGroup = document.getElementById('history-group');
const historyLabel = document.querySelector('.history-label');
const drawHistory = document.getElementById('draw-history');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const copyHistoryBtn = document.getElementById('copy-history-btn');
const historyFeedback = document.getElementById('history-feedback');
const undoBtn = document.getElementById('undo-btn');

const STORAGE_KEY = 'helpful-website:list-randomizer:v1';
const HISTORY_LIMIT = 500;
const UNDO_LIMIT = 50;

let historyItems = [];
let undoStack = [];
let resultState = 'empty';
const EMPTY_RESULT_TEXT = 'Enter a list, then click Pick Random.';

function setResult(text, state, animate) {
  resultDisplay.textContent = text;
  resultState = state;
  resultDisplay.dataset.state = state;
  if (animate) {
    resultDisplay.classList.remove('pop');
    void resultDisplay.offsetWidth;
    resultDisplay.classList.add('pop');
  } else {
    resultDisplay.classList.remove('pop');
  }
}

function emptyListMessage() {
  if (removePickedCheck && removePickedCheck.checked && historyItems.length > 0) {
    return 'Every item has been picked. Undo the last draw or add more items.';
  }
  return 'Enter some items first.';
}

function getItems() {
  return inputList.value.split('\n').map(s => s.trim()).filter(s => s !== '');
}

function updateItemCount() {
  const items = getItems();
  itemCount.textContent = items.length + ' item' + (items.length !== 1 ? 's' : '');
}

function removePickedItems(picked) {
  const remaining = getItems();
  picked.forEach(item => {
    const index = remaining.indexOf(item);
    if (index !== -1) remaining.splice(index, 1);
  });
  inputList.value = remaining.join('\n');
  updateItemCount();
}

function renderHistory() {
  if (!historyGroup || !drawHistory) return;
  drawHistory.innerHTML = '';
  historyItems.forEach(item => {
    const li = document.createElement('li');
    li.textContent = item;
    drawHistory.appendChild(li);
  });
  historyGroup.style.display = historyItems.length ? '' : 'none';
  if (historyLabel) {
    historyLabel.textContent = 'Draw history (' + historyItems.length
      + (historyItems.length === 1 ? ' winner' : ' winners') + ')';
  }
  updateUndoButton();
}

function addToHistory(picked) {
  picked.forEach(item => historyItems.push(item));
  if (historyItems.length > HISTORY_LIMIT) {
    historyItems = historyItems.slice(-HISTORY_LIMIT);
  }
  renderHistory();
}

function clearHistory() {
  historyItems = [];
  clearUndo();
  renderHistory();
  saveState();
}

function updateUndoButton() {
  if (undoBtn) undoBtn.disabled = undoStack.length === 0;
}

function pushUndoSnapshot() {
  undoStack.push({
    list: inputList.value,
    result: resultDisplay.textContent,
    state: resultState,
    results: resultList.value,
    history: historyItems.slice()
  });
  if (undoStack.length > UNDO_LIMIT) undoStack.shift();
  updateUndoButton();
}

function clearUndo() {
  undoStack = [];
  updateUndoButton();
}

function undoLastDraw() {
  if (!undoStack.length) return;
  const snapshot = undoStack.pop();
  inputList.value = snapshot.list;
  setResult(snapshot.result, snapshot.state || 'result');
  resultList.value = snapshot.results;
  historyItems = snapshot.history.slice();
  renderHistory();
  updateItemCount();
  saveState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      list: inputList.value,
      pickCount: pickCountInput.value,
      removePicked: !!(removePickedCheck && removePickedCheck.checked),
      result: resultDisplay.textContent,
      state: resultState,
      results: resultList.value,
      history: historyItems
    }));
  } catch (err) {
    /* Storage can be full or blocked. The tool still works without saving. */
  }
}

function loadState() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (err) {
    return false;
  }
  if (!saved || typeof saved !== 'object') return false;

  if (typeof saved.list === 'string') inputList.value = saved.list;
  if (typeof saved.pickCount === 'string' || typeof saved.pickCount === 'number') {
    pickCountInput.value = String(saved.pickCount);
  }
  if (removePickedCheck) removePickedCheck.checked = !!saved.removePicked;
  if (typeof saved.result === 'string' && saved.result !== 'Click Pick Random to choose an item') {
    setResult(saved.result, typeof saved.state === 'string' ? saved.state : 'result');
  }
  if (typeof saved.results === 'string') resultList.value = saved.results;
  if (Array.isArray(saved.history)) {
    historyItems = saved.history
      .filter(item => typeof item === 'string')
      .slice(-HISTORY_LIMIT);
  }
  renderHistory();
  updateItemCount();
  return true;
}

function randInt(min, max) {
  const range = max - min + 1;
  const limit = Math.floor(4294967296 / range) * range;
  const array = new Uint32Array(1);
  let value;
  do {
    crypto.getRandomValues(array);
    value = array[0];
  } while (value >= limit);
  return min + (value % range);
}

function fisherYatesShuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickRandom() {
  const items = getItems();
  if (items.length === 0) {
    setResult(emptyListMessage(), 'error');
    return;
  }
  pushUndoSnapshot();
  const picked = items[randInt(0, items.length - 1)];
  setResult(picked, 'winner', true);
  resultList.value = picked;
  addToHistory([picked]);
  if (removePickedCheck && removePickedCheck.checked) {
    removePickedItems([picked]);
  }
  saveState();
}

function pickMultiple() {
  const items = getItems();
  if (items.length === 0) {
    setResult(emptyListMessage(), 'error');
    return;
  }
  pushUndoSnapshot();
  let count = parseInt(pickCountInput.value, 10) || 1;
  if (count < 1) count = 1;
  if (count > items.length) count = items.length;
  const shuffled = fisherYatesShuffle([...items]);
  const picked = shuffled.slice(0, count);
  setResult(
    picked.length === 1 ? picked[0] : picked.join(', '),
    picked.length === 1 ? 'winner' : 'winners',
    true
  );
  resultList.value = picked.join('\n');
  addToHistory(picked);
  if (removePickedCheck && removePickedCheck.checked) {
    removePickedItems(picked);
  }
  saveState();
}

function shuffleList() {
  const items = getItems();
  if (items.length === 0) {
    setResult('Enter some items first.', 'error');
    return;
  }
  const shuffled = fisherYatesShuffle([...items]);
  setResult(shuffled.length + (shuffled.length === 1 ? ' item reordered' : ' items reordered'), 'shuffled', true);
  resultList.value = shuffled.join('\n');
  clearUndo();
  saveState();
}

function clearAll() {
  inputList.value = '';
  setResult(EMPTY_RESULT_TEXT, 'empty');
  resultList.value = '';
  historyItems = [];
  clearUndo();
  renderHistory();
  updateItemCount();
  saveState();
}

inputList.addEventListener('input', () => {
  updateItemCount();
  clearUndo();
  saveState();
});

pickBtn.addEventListener('click', pickRandom);

pickMultipleBtn.addEventListener('click', pickMultiple);

shuffleBtn.addEventListener('click', shuffleList);

clearBtn.addEventListener('click', clearAll);

loadExampleBtn.addEventListener('click', () => {
  inputList.value = 'Alice\nBob\nCharlie\nDiana\nEve\nFrank';
  setResult(EMPTY_RESULT_TEXT, 'empty');
  resultList.value = '';
  historyItems = [];
  clearUndo();
  renderHistory();
  updateItemCount();
  saveState();
});

if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener('click', clearHistory);
}

if (copyHistoryBtn) {
  copyHistoryBtn.addEventListener('click', () => {
    const text = historyItems.map((item, index) => (index + 1) + '. ' + item).join('\n');
    navigator.clipboard.writeText(text).then(() => {
      historyFeedback.textContent = 'Copied!';
      historyFeedback.style.display = '';
      setTimeout(() => { historyFeedback.style.display = 'none'; }, 2000);
    }).catch(() => {});
  });
}

if (undoBtn) {
  undoBtn.addEventListener('click', undoLastDraw);
}

pickCountInput.addEventListener('input', saveState);
if (removePickedCheck) {
  removePickedCheck.addEventListener('change', saveState);
}

copyBtn.addEventListener('click', () => {
  if (!resultList.value) return;
  navigator.clipboard.writeText(resultList.value).then(() => {
    copyFeedback.style.display = '';
    copyFeedback.textContent = 'Copied!';
    setTimeout(() => { copyFeedback.style.display = 'none'; }, 2000);
  }).catch(() => {});
});

const restored = loadState();
if (!restored) {
  updateItemCount();
  renderHistory();
}
