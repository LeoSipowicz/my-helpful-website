document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('input-text');
  const output = document.getElementById('output-text');
  const stats = document.getElementById('clean-stats');
  const copyBtn = document.getElementById('copy-btn');
  const copyFeedback = document.getElementById('copy-feedback');
  const downloadBtn = document.getElementById('download-btn');
  const clearBtn = document.getElementById('clear-btn');
  const exampleBtn = document.getElementById('example-btn');
  const sortSelect = document.getElementById('sort-lines');

  const optTrim = document.getElementById('opt-trim');
  const optSpaces = document.getElementById('opt-spaces');
  const optBlank = document.getElementById('opt-blank');
  const optDup = document.getElementById('opt-dup');
  const optDupCase = document.getElementById('opt-dup-case');
  const optReverse = document.getElementById('opt-reverse');
  const optNumber = document.getElementById('opt-number');
  const optJoin = document.getElementById('opt-join');

  if (!input || !output) return;

  const EXAMPLE = [
    '  Apple',
    'Banana',
    'apple',
    'Cherry',
    '',
    'Banana',
    '  Date',
    'Elderberry',
    'Cherry'
  ].join('\n');

  function process() {
    const raw = input.value;
    let lines = raw === '' ? [] : raw.replace(/\r\n?/g, '\n').split('\n');
    const linesIn = lines.length;

    if (optSpaces.checked) {
      lines = lines.map(line => line.replace(/[ \t\u00a0]+/g, ' '));
    }
    if (optTrim.checked) {
      lines = lines.map(line => line.trim());
    }
    if (optBlank.checked) {
      lines = lines.filter(line => line.trim() !== '');
    }

    let removed = 0;
    if (optDup.checked) {
      const seen = new Set();
      const kept = [];
      const ignoreCase = optDupCase.checked;
      for (const line of lines) {
        const key = ignoreCase ? line.toLowerCase() : line;
        if (seen.has(key)) {
          removed++;
          continue;
        }
        seen.add(key);
        kept.push(line);
      }
      lines = kept;
    }

    const sortMode = sortSelect.value;
    if (sortMode === 'az' || sortMode === 'za') {
      const direction = sortMode === 'az' ? 1 : -1;
      lines.sort((a, b) => direction * a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }));
    } else if (sortMode === 'short' || sortMode === 'long') {
      const direction = sortMode === 'short' ? 1 : -1;
      lines.sort((a, b) => {
        const byLength = a.length - b.length;
        if (byLength !== 0) return direction * byLength;
        return a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
      });
    }

    if (optReverse.checked) {
      lines.reverse();
    }

    if (optNumber.checked) {
      lines = lines.map((line, index) => (index + 1) + '. ' + line);
    }

    let result = lines.join('\n');
    if (optJoin.checked) {
      result = lines.join(' ');
    }
    output.value = result;

    const inLabel = linesIn === 1 ? ' line in, ' : ' lines in, ';
    const outLabel = lines.length === 1 ? ' line out, ' : ' lines out, ';
    const dupLabel = removed === 1 ? ' duplicate removed, ' : ' duplicates removed, ';
    stats.textContent = linesIn + inLabel + lines.length + outLabel + removed + dupLabel + result.length + ' characters.';
  }

  function showCopied() {
    copyFeedback.style.display = '';
    window.setTimeout(() => {
      copyFeedback.style.display = 'none';
    }, 2000);
  }

  input.addEventListener('input', process);
  sortSelect.addEventListener('change', process);
  [optTrim, optSpaces, optBlank, optDup, optDupCase, optReverse, optNumber, optJoin].forEach(option => {
    option.addEventListener('change', process);
  });

  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(output.value).then(showCopied).catch(() => {});
  });

  downloadBtn.addEventListener('click', () => {
    const blob = new Blob([output.value], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cleaned-text.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    process();
    input.focus();
  });

  exampleBtn.addEventListener('click', () => {
    input.value = EXAMPLE;
    optTrim.checked = true;
    optBlank.checked = true;
    optDup.checked = true;
    process();
    input.focus();
  });

  process();
});
