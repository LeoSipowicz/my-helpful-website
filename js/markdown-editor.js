const mdInput = document.getElementById('md-input');
const mdPreview = document.getElementById('md-preview');
const copyBtn = document.getElementById('copy-btn');
const copyFeedback = document.getElementById('copy-feedback');
const clearBtn = document.getElementById('clear-btn');
const wordCount = document.getElementById('word-count');
const charCount = document.getElementById('char-count');

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function sanitizeUrl(raw, allowContact) {
  const cleaned = raw.replace(/&amp;/g, '&').replace(/[\u0000-\u0020\u007F]+/g, '');
  const match = cleaned.match(/^([a-z][a-z0-9+.-]*):/i);
  if (!match) return raw;
  const scheme = match[1].toLowerCase();
  const allowed = allowContact ? ['http', 'https', 'mailto', 'tel'] : ['http', 'https'];
  return allowed.indexOf(scheme) !== -1 ? raw : null;
}

function renderMarkdown(text) {
  if (!text.trim()) return '';

  const lines = text.split('\n');
  let html = '';
  let inList = false;
  let listType = null;

  function closeList() {
    if (inList) {
      html += '</' + listType + '>\n';
      inList = false;
      listType = null;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      closeList();
      html += '<hr>\n';
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      closeList();
      const level = hMatch[1].length;
      const content = processInline(hMatch[2]);
      html += '<h' + level + '>' + content + '</h' + level + '>\n';
      continue;
    }

    // Blockquote
    const bqMatch = line.match(/^>\s?(.*)$/);
    if (bqMatch) {
      closeList();
      html += '<blockquote>' + processInline(bqMatch[1]) + '</blockquote>\n';
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^[\*\-\+]\s+(.+)$/);
    if (ulMatch) {
      if (!inList || listType !== 'ul') {
        closeList();
        html += '<ul>\n';
        inList = true;
        listType = 'ul';
      }
      html += '<li>' + processInline(ulMatch[1]) + '</li>\n';
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (!inList || listType !== 'ol') {
        closeList();
        html += '<ol>\n';
        inList = true;
        listType = 'ol';
      }
      html += '<li>' + processInline(olMatch[1]) + '</li>\n';
      continue;
    }

    // Fenced code block
    if (/^```/.test(line)) {
      closeList();
      const lang = line.slice(3).trim();
      let code = '';
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        code += lines[i] + '\n';
        i++;
      }
      const langAttr = lang ? ' class="lang-' + escapeHtml(lang) + '"' : '';
      html += '<pre><code' + langAttr + '>' + escapeHtml(code.trimEnd()) + '</code></pre>\n';
      continue;
    }

    // Empty line
    if (line === '') {
      closeList();
      continue;
    }

    // Regular paragraph
    closeList();
    html += '<p>' + processInline(line) + '</p>\n';
  }

  closeList();
  return html;
}

function processInline(text) {
  let result = escapeHtml(text);

  // Stash rendered spans so emphasis rules never alter tag attributes or URLs.
  let prefix = '%%%MD';
  while (result.indexOf(prefix) !== -1) prefix += 'X';
  const tokens = [];
  function stash(html) {
    const placeholder = prefix + tokens.length + '%%%';
    tokens.push(html);
    return placeholder;
  }

  // Inline code
  result = result.replace(/`([^`]+)`/g, function(match, content) {
    return stash('<code>' + content + '</code>');
  });

  // Images: ![alt](src)
  result = result.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function(match, alt, src) {
    const safeSrc = sanitizeUrl(src, false);
    if (safeSrc === null) return alt;
    return stash('<img src="' + safeSrc + '" alt="' + alt + '">');
  });

  // Links: [text](url)
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function(match, label, href) {
    const safeHref = sanitizeUrl(href, true);
    if (safeHref === null) return label;
    return stash('<a href="' + safeHref + '">' + label + '</a>');
  });

  // Bold: **text** or __text__
  result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  result = result.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic: *text* or _text_
  result = result.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  result = result.replace(/_([^_]+)_/g, '<em>$1</em>');

  // Strikethrough: ~~text~~
  result = result.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  // Restore spans in reverse so nested placeholders resolve correctly.
  for (let i = tokens.length - 1; i >= 0; i--) {
    result = result.split(prefix + i + '%%%').join(tokens[i]);
  }

  return result;
}

function updatePreview() {
  const text = mdInput.value;
  const rendered = renderMarkdown(text);
  mdPreview.innerHTML = rendered || '<p class="preview-placeholder">Rendered preview will appear here...</p>';

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  wordCount.textContent = words;
  charCount.textContent = chars;
}

mdInput.addEventListener('input', updatePreview);

clearBtn.addEventListener('click', () => {
  mdInput.value = '';
  mdPreview.innerHTML = '<p class="preview-placeholder">Rendered preview will appear here...</p>';
  wordCount.textContent = '0';
  charCount.textContent = '0';
  mdInput.focus();
});

copyBtn.addEventListener('click', () => {
  const html = mdPreview.innerHTML;
  if (!html || html.includes('preview-placeholder')) {
    copyFeedback.textContent = 'Nothing to copy';
    copyFeedback.style.display = '';
    setTimeout(() => { copyFeedback.style.display = 'none'; }, 2000);
    return;
  }
  navigator.clipboard.writeText(html).then(() => {
    copyFeedback.textContent = 'Copied!';
    copyFeedback.style.display = '';
    setTimeout(() => { copyFeedback.style.display = 'none'; }, 2000);
  }).catch(() => {});
});

updatePreview();
