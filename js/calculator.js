document.addEventListener('DOMContentLoaded', () => {
  const shell = document.getElementById('calc');
  const exprEl = document.getElementById('calc-expression');
  const resultEl = document.getElementById('calc-result');
  const angleBtn = document.getElementById('calc-angle');
  const invBtn = document.getElementById('calc-inv');
  const memoryEl = document.getElementById('calc-memory');
  const historyList = document.getElementById('calc-history');
  const clearHistoryBtn = document.getElementById('calc-clear-history');
  const emptyHistoryMsg = document.getElementById('calc-history-empty');

  let expr = '';
  let angleMode = 'deg';
  let invMode = false;
  let memory = 0;
  let lastWasEquals = false;
  let overrideExpr = null;
  const history = [];
  const MAX_HISTORY = 50;

  function toRad(value) {
    return angleMode === 'deg' ? value * Math.PI / 180 : value;
  }

  function fromRad(value) {
    return angleMode === 'deg' ? value * 180 / Math.PI : value;
  }

  function factorial(n) {
    if (!Number.isInteger(n) || n < 0) {
      throw new Error('Factorial needs a whole number');
    }
    if (n > 170) return Infinity;
    let total = 1;
    for (let i = 2; i <= n; i++) total *= i;
    return total;
  }

  function applyFunction(name, x) {
    switch (name) {
      case 'sin': return Math.sin(toRad(x));
      case 'cos': return Math.cos(toRad(x));
      case 'tan': return Math.tan(toRad(x));
      case 'asin':
        if (x < -1 || x > 1) throw new Error('Inverse sine needs a value from -1 to 1');
        return fromRad(Math.asin(x));
      case 'acos':
        if (x < -1 || x > 1) throw new Error('Inverse cosine needs a value from -1 to 1');
        return fromRad(Math.acos(x));
      case 'atan': return fromRad(Math.atan(x));
      case 'log':
        if (x <= 0) throw new Error('Logarithm needs a positive number');
        return Math.log10(x);
      case 'ln':
        if (x <= 0) throw new Error('Natural log needs a positive number');
        return Math.log(x);
      case 'sqrt':
        if (x < 0) throw new Error('Cannot take the square root of a negative number');
        return Math.sqrt(x);
      case 'abs': return Math.abs(x);
      case 'exp': return Math.exp(x);
      default: throw new Error('Unknown function');
    }
  }

  function tokenize(str) {
    const tokens = [];
    let i = 0;
    const isDigit = (c) => c >= '0' && c <= '9';
    while (i < str.length) {
      const c = str[i];
      if (c === ' ') { i++; continue; }
      if (isDigit(c) || c === '.') {
        let j = i;
        let seenDot = false;
        while (j < str.length && (isDigit(str[j]) || (str[j] === '.' && !seenDot))) {
          if (str[j] === '.') seenDot = true;
          j++;
        }
        if (j < str.length && (str[j] === 'e' || str[j] === 'E')) {
          let k = j + 1;
          if (k < str.length && (str[k] === '+' || str[k] === '-')) k++;
          if (k < str.length && isDigit(str[k])) {
            while (k < str.length && isDigit(str[k])) k++;
            j = k;
          }
        }
        const value = parseFloat(str.slice(i, j));
        if (Number.isNaN(value)) throw new Error('Invalid number');
        tokens.push({ type: 'num', value });
        i = j;
        continue;
      }
      if (/[a-zA-Z]/.test(c)) {
        let j = i;
        while (j < str.length && /[a-zA-Z]/.test(str[j])) j++;
        const word = str.slice(i, j).toLowerCase();
        i = j;
        if (word === 'pi') tokens.push({ type: 'num', value: Math.PI });
        else if (word === 'e') tokens.push({ type: 'num', value: Math.E });
        else tokens.push({ type: 'func', name: word });
        continue;
      }
      if (c === '(') { tokens.push({ type: 'lparen' }); i++; continue; }
      if (c === ')') { tokens.push({ type: 'rparen' }); i++; continue; }
      if ('+-*/^%!'.includes(c)) { tokens.push({ type: 'op', op: c }); i++; continue; }
      throw new Error('Invalid character');
    }
    return tokens;
  }

  function evaluateExpression(str) {
    const tokens = tokenize(str);
    if (!tokens.length) throw new Error('Enter a calculation');
    let pos = 0;

    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }

    function parseExpression() {
      let value = parseTerm();
      while (peek() && peek().type === 'op' && (peek().op === '+' || peek().op === '-')) {
        const op = next().op;
        const rhs = parseTerm();
        value = op === '+' ? value + rhs : value - rhs;
      }
      return value;
    }

    function parseTerm() {
      let value = parseUnary();
      while (peek() && peek().type === 'op' && (peek().op === '*' || peek().op === '/')) {
        const op = next().op;
        const rhs = parseUnary();
        if (op === '*') {
          value *= rhs;
        } else {
          if (rhs === 0) throw new Error('Cannot divide by zero');
          value /= rhs;
        }
      }
      return value;
    }

    function parseUnary() {
      const t = peek();
      if (t && t.type === 'op' && (t.op === '+' || t.op === '-')) {
        next();
        const value = parseUnary();
        return t.op === '-' ? -value : value;
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePostfix();
      if (peek() && peek().type === 'op' && peek().op === '^') {
        next();
        const exponent = parseUnary();
        return Math.pow(base, exponent);
      }
      return base;
    }

    function parsePostfix() {
      let value = parsePrimary();
      while (peek() && peek().type === 'op' && (peek().op === '!' || peek().op === '%')) {
        const op = next().op;
        if (op === '%') value = value / 100;
        else value = factorial(value);
      }
      return value;
    }

    function parsePrimary() {
      const t = next();
      if (!t) throw new Error('Incomplete expression');
      if (t.type === 'num') return t.value;
      if (t.type === 'lparen') {
        const value = parseExpression();
        const close = next();
        if (!close || close.type !== 'rparen') throw new Error('Check your parentheses');
        return value;
      }
      if (t.type === 'func') {
        if (!peek() || peek().type !== 'lparen') throw new Error('Expected ( after ' + t.name);
        next();
        const arg = parseExpression();
        const close = next();
        if (!close || close.type !== 'rparen') throw new Error('Check your parentheses');
        return applyFunction(t.name, arg);
      }
      throw new Error('Invalid expression');
    }

    const result = parseExpression();
    if (pos !== tokens.length) throw new Error('Invalid expression');
    return result;
  }

  function evaluateSafe(str) {
    try {
      const value = evaluateExpression(str);
      if (typeof value !== 'number' || Number.isNaN(value)) {
        return { ok: false, error: 'Invalid expression' };
      }
      return { ok: true, value };
    } catch (err) {
      return { ok: false, error: err.message || 'Invalid expression' };
    }
  }

  function formatNumber(value) {
    if (typeof value !== 'number' || Number.isNaN(value)) return 'Error';
    if (!isFinite(value)) return value > 0 ? 'Infinity' : '-Infinity';
    if (value === 0) return '0';
    return String(Number(value.toPrecision(12)));
  }

  function prettyExpr(str) {
    return str
      .replace(/\*/g, '×')
      .replace(/\//g, '÷')
      .replace(/\bpi\b/g, 'π')
      .replace(/sqrt/g, '√');
  }

  function render() {
    if (overrideExpr !== null) {
      exprEl.textContent = overrideExpr;
      return;
    }
    exprEl.textContent = expr ? prettyExpr(expr) : '0';
    if (expr.trim() === '') {
      resultEl.textContent = '';
      resultEl.classList.remove('error');
      return;
    }
    const res = evaluateSafe(expr);
    if (res.ok) {
      resultEl.textContent = formatNumber(res.value);
      resultEl.classList.remove('error');
    } else {
      resultEl.textContent = '';
      resultEl.classList.remove('error');
    }
  }

  function isOperatorToken(token) {
    return token === '+' || token === '-' || token === '*' || token === '/' ||
      token === '^' || token === '%' || token === '!';
  }

  function insertToken(token) {
    if (lastWasEquals) {
      if (!isOperatorToken(token)) expr = '';
      lastWasEquals = false;
      overrideExpr = null;
    }
    expr += token;
    render();
  }

  function toggleSign(value) {
    if (!value) return '-';
    const match = value.match(/(\d+\.?\d*|\.\d+)$/);
    if (match) {
      const start = value.length - match[0].length;
      const before = value.slice(0, start);
      if (before.endsWith('-')) {
        const beforeMinus = before.slice(0, -1);
        if (beforeMinus === '' || /[+\-*/^(]$/.test(beforeMinus)) {
          return beforeMinus + match[0];
        }
      }
      return before + '-' + match[0];
    }
    if (value.startsWith('-(') && value.endsWith(')')) {
      return value.slice(2, -1);
    }
    return '-(' + value + ')';
  }

  function addHistory(originalExpr, resultText) {
    history.unshift({ expr: originalExpr, result: resultText });
    if (history.length > MAX_HISTORY) history.pop();
    renderHistory();
  }

  function renderHistory() {
    historyList.innerHTML = '';
    if (!history.length) {
      emptyHistoryMsg.style.display = 'block';
      return;
    }
    emptyHistoryMsg.style.display = 'none';
    history.forEach((item) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      const exprSpan = document.createElement('span');
      exprSpan.className = 'hist-expr';
      exprSpan.textContent = prettyExpr(item.expr) + ' =';
      const resultSpan = document.createElement('span');
      resultSpan.className = 'hist-result';
      resultSpan.textContent = item.result;
      btn.append(exprSpan, resultSpan);
      btn.addEventListener('click', () => {
        expr = item.result;
        lastWasEquals = false;
        overrideExpr = null;
        render();
      });
      li.appendChild(btn);
      historyList.appendChild(li);
    });
  }

  function doEquals() {
    const original = expr;
    const res = evaluateSafe(original);
    if (!res.ok) {
      exprEl.textContent = original ? prettyExpr(original) : '0';
      resultEl.textContent = res.error;
      resultEl.classList.add('error');
      overrideExpr = null;
      return;
    }
    const formatted = formatNumber(res.value);
    addHistory(original, formatted);
    overrideExpr = (original ? prettyExpr(original) : '0') + ' =';
    exprEl.textContent = overrideExpr;
    resultEl.textContent = formatted;
    resultEl.classList.remove('error');
    expr = formatted;
    lastWasEquals = true;
  }

  function currentValue() {
    const res = evaluateSafe(expr);
    return res.ok ? res.value : null;
  }

  function updateMemoryDisplay() {
    memoryEl.textContent = memory !== 0 ? 'M' : '';
  }

  function handleMemory(action) {
    if (action === 'mc') {
      memory = 0;
      updateMemoryDisplay();
      return;
    }
    if (action === 'mr') {
      insertToken(formatNumber(memory));
      return;
    }
    const value = currentValue();
    if (value === null) return;
    memory = action === 'mplus' ? memory + value : memory - value;
    updateMemoryDisplay();
  }

  function handleAction(action) {
    if (action === 'clear') {
      expr = '';
      lastWasEquals = false;
      overrideExpr = null;
      resultEl.textContent = '';
      resultEl.classList.remove('error');
      render();
    } else if (action === 'back') {
      if (lastWasEquals) {
        expr = '';
        lastWasEquals = false;
        overrideExpr = null;
        resultEl.textContent = '';
      } else {
        expr = expr.slice(0, -1);
      }
      resultEl.classList.remove('error');
      render();
    } else if (action === 'sign') {
      expr = toggleSign(expr);
      lastWasEquals = false;
      overrideExpr = null;
      resultEl.classList.remove('error');
      render();
    } else if (action === 'equals') {
      doEquals();
    }
  }

  function toggleAngle() {
    angleMode = angleMode === 'deg' ? 'rad' : 'deg';
    angleBtn.textContent = angleMode.toUpperCase();
    angleBtn.setAttribute('aria-pressed', angleMode === 'rad' ? 'true' : 'false');
    render();
  }

  function toggleInverse() {
    invMode = !invMode;
    invBtn.classList.toggle('active', invMode);
    invBtn.setAttribute('aria-pressed', invMode ? 'true' : 'false');
    document.querySelectorAll('[data-fn][data-inv]').forEach((btn) => {
      const name = invMode ? btn.dataset.inv : btn.dataset.fn;
      btn.textContent = name;
      btn.dataset.insert = name + '(';
    });
  }

  shell.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || !shell.contains(btn)) return;
    if (btn.id === 'calc-angle') { toggleAngle(); return; }
    if (btn.id === 'calc-inv') { toggleInverse(); return; }
    if (btn.dataset.mem) { handleMemory(btn.dataset.mem); return; }
    if (btn.dataset.action) { handleAction(btn.dataset.action); return; }
    if (btn.dataset.insert !== undefined) { insertToken(btn.dataset.insert); }
  });

  clearHistoryBtn.addEventListener('click', () => {
    history.length = 0;
    renderHistory();
  });

  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    const key = e.key;
    if (/^[0-9]$/.test(key)) { e.preventDefault(); insertToken(key); return; }
    if (key === '.' || key === ',') { e.preventDefault(); insertToken('.'); return; }
    if (key === '+' || key === '-' || key === '*' || key === '/' || key === '^') {
      e.preventDefault(); insertToken(key); return;
    }
    if (key === '%' || key === '!') { e.preventDefault(); insertToken(key); return; }
    if (key === '(' || key === ')') { e.preventDefault(); insertToken(key); return; }
    if (key === 'Enter' || key === '=') { e.preventDefault(); doEquals(); return; }
    if (key === 'Backspace') { e.preventDefault(); handleAction('back'); return; }
    if (key === 'Escape') { e.preventDefault(); handleAction('clear'); }
  });

  updateMemoryDisplay();
  renderHistory();
  render();
});
