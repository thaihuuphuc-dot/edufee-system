// Tách hình TikZ và chuyển các macro LaTeX thường gặp (ex_test) sang dạng KaTeX hiểu.

const readBraced = (text, start) => {
  if (text[start] !== '{') return null;
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (char === '\\') { i += 1; continue; }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return { value: text.slice(start + 1, i), end: i + 1 };
    }
  }
  return null;
};

const replaceBracedCommand = (text, name, argCount, build) => {
  const regexp = new RegExp(`\\\\${name}\\b`, 'g');
  let result = '';
  let last = 0;
  let match;

  while ((match = regexp.exec(text))) {
    let index = match.index + match[0].length;
    const args = [];
    let ok = true;

    for (let i = 0; i < argCount; i += 1) {
      while (index < text.length && /[\s]/.test(text[index])) index += 1;
      const group = readBraced(text, index);
      if (!group) { ok = false; break; }
      args.push(group.value);
      index = group.end;
    }

    if (!ok) continue;
    result += text.slice(last, match.index) + build(...args);
    last = index;
    regexp.lastIndex = index;
  }

  return result + text.slice(last);
};

const convertMathMacros = (text) => replaceBracedCommand(
  replaceBracedCommand(
    replaceBracedCommand(text, 'vv', 1, (body) => `\\vec{${body}}`),
    'heva', 1, (body) => `\\begin{cases}${body.replace(/&/g, '')}\\end{cases}`
  ),
  'hoac', 1, (body) => `\\left[\\begin{array}{l}${body.replace(/&/g, '')}\\end{array}\\right.`
);

// \systeme{a=b,c=d} (không có trong KaTeX): đổi thành hệ phương trình cases.
const convertSysteme = (text) => replaceBracedCommand(
  text.replace(/\\systeme(?:\[[^\]]*\])?(?=\{)/g, '\\systeme'),
  'systeme', 1, (body) => `\\begin{cases}${body.replace(/\s*,\s*/g, '\\\\')}\\end{cases}`
);

// Lệnh định dạng chữ trong đề (thường gặp khi dán từ file .tex), bỏ vỏ giữ nội dung.
const TEXT_MACROS = ['textrm', 'textsf', 'texttt', 'textbf', 'textit', 'emph', 'underline'];
const convertTextMacros = (text) => TEXT_MACROS
  .concat(TEXT_MACROS) // hai lượt để bỏ được lệnh lồng nhau như \textbf{\textit{x}}
  .reduce((result, name) => replaceBracedCommand(result, name, 1, (body) => body), text);

// ```latex ... ```, ```tikz ... ``` hoặc LaTeX/TikZ dán trực tiếp (kèm preamble tuỳ chọn).
const FIGURE_RE = /```(?:latex|tikz|tex)[\s\S]*?```|(?:(?:\\usepackage(?:\[[^\]]*\])?\{[^{}]*\}|\\usetikzlibrary(?:\[[^\]]*\])?\{[^{}]*\}|\\usepgfplotslibrary(?:\[[^\]]*\])?\{[^{}]*\}|\\pgfplotsset(?:\[[^\]]*\])?\{[^{}]*\})\s*)*(?:\\begin\{(tikzpicture|tikzcd|circuitikz|axis|polaraxis|semilogxaxis|semilogyaxis|loglogaxis)\}[\s\S]*?\\end\{\1\}|\\begin\{venndiagram[23]?sets\}[\s\S]*?\\end\{venndiagram[23]?sets\}|\\chemfig\{(?:[^{}]|\{[^{}]*\})*\}|\\polylongdiv(?:\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\}\{(?:[^{}]|\{[^{}]*\})*\})/gi;

const cleanText = (text) => convertTextMacros(convertSysteme(convertMathMacros(text)))
  .replace(/\\(?:begin|end)\{(?:center|flushleft|flushright|itemize|enumerate|description)\}\s*/g, '')
  .replace(/\\item\b\s*/g, '\n• ')
  .trim();

export function splitLatexParts(source = '') {
  const text = replaceBracedCommand(String(source ?? ''), 'immini', 2, (body, figure) => `${body}\n${figure}`);
  const parts = [];
  const regexp = new RegExp(FIGURE_RE.source, 'gi');
  let last = 0;
  let match;

  while ((match = regexp.exec(text))) {
    let start = match.index;
    let end = regexp.lastIndex;
    // Hình nằm trong $...$ hoặc $$...$$ thì bỏ cặp dấu $ bọc ngoài.
    const before = text.slice(last, start);
    const dollars = before.match(/\${1,2}$/)?.[0];
    if (dollars && text.startsWith(dollars, end)) {
      start -= dollars.length;
      end += dollars.length;
    }

    if (start > last) parts.push({ type: 'text', value: cleanText(text.slice(last, start)) });

    const block = match[0];
    const code = /^```/.test(block)
      ? block.replace(/^```(?:latex|tikz|tex)\s*/i, '').replace(/```$/, '').trim()
      : block.trim();
    parts.push({ type: 'figure', value: code });
    last = end;
    regexp.lastIndex = end;
  }

  if (last < text.length) parts.push({ type: 'text', value: cleanText(text.slice(last)) });
  return parts;
}
