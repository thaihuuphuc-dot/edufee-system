import test from 'node:test';
import assert from 'node:assert/strict';
import { splitLatexParts } from './latex-text.js';

test('tách TikZ dán trực tiếp thành phần hình', () => {
  const parts = splitLatexParts(String.raw`Cho hình
\begin{tikzpicture}\draw (0,0)--(1,1);\end{tikzpicture}
như trên.`);

  assert.equal(parts.length, 3);
  assert.equal(parts[0].type, 'text');
  assert.equal(parts[1].type, 'figure');
  assert.equal(parts[1].value, String.raw`\begin{tikzpicture}\draw (0,0)--(1,1);\end{tikzpicture}`);
  assert.match(parts[2].value, /như trên/);
});

test('nhận lệnh vẽ hình không có tikzpicture', () => {
  const parts = splitLatexParts(String.raw`Câu hỏi: \chemfig{H_2O}
\polylongdiv{x^2-1}{x-1}
\begin{venndiagram2sets}\fillANotB\end{venndiagram2sets}`);

  const figures = parts.filter((part) => part.type === 'figure').map((part) => part.value);
  assert.equal(figures.length, 3);
  assert.match(figures[0], /^\\chemfig/);
  assert.match(figures[1], /^\\polylongdiv/);
  assert.match(figures[2], /^\\begin\{venndiagram2sets\}/);
});

test('đổi \\vv sang \\vec cho KaTeX', () => {
  const [part] = splitLatexParts(String.raw`Vectơ $\vv{AB}$ cùng phương $\vv{CD}$`);
  assert.equal(part.value, String.raw`Vectơ $\vec{AB}$ cùng phương $\vec{CD}$`);
});

test('đổi \\systeme sang hệ cases cho KaTeX', () => {
  const [part] = splitLatexParts(String.raw`Hệ $\systeme{x+y=2, x-y=0}$`);
  assert.equal(part.type, 'text');
  assert.equal(part.value, String.raw`Hệ $\begin{cases}x+y=2\\x-y=0\end{cases}$`);
});

test('bỏ lệnh định dạng chữ và danh sách khi dán từ .tex', () => {
  const [part] = splitLatexParts(String.raw`\textbf{Cho} \emph{tam giác} $ABC$:
\begin{enumerate}
\item Tính $AB$.
\item Tính $AC$.
\end{enumerate}`);

  assert.equal(part.type, 'text');
  assert.doesNotMatch(part.value, /\\(?:textbf|emph|begin|end|item)\b/);
  assert.match(part.value, /Cho tam giác \$ABC\$:/);
  assert.match(part.value, /• Tính \$AB\$\./);
});

test('bỏ cặp $ bọc quanh hình dán trong công thức', () => {
  const parts = splitLatexParts(String.raw`Bảng biến thiên: $\begin{tikzpicture}\draw (0,0)--(1,1);\end{tikzpicture}$`);

  assert.equal(parts.length, 2);
  assert.equal(parts[0].value, 'Bảng biến thiên:');
  assert.equal(parts[1].type, 'figure');
});

test('giữ preamble ngay trước tikzpicture trong phần hình', () => {
  const parts = splitLatexParts(String.raw`\usepackage{pgfplots}
\pgfplotsset{compat=1.16}
\begin{tikzpicture}\begin{axis}\addplot {x^2};\end{axis}\end{tikzpicture}`);

  assert.equal(parts.length, 1);
  assert.equal(parts[0].type, 'figure');
  assert.match(parts[0].value, /^\\usepackage\{pgfplots\}/);
});

test('vẫn đọc khối ```latex cũ', () => {
  const parts = splitLatexParts('```latex\n\\begin{tikzpicture}\\draw (0,0)--(1,1);\\end{tikzpicture}\n```');
  assert.equal(parts.length, 1);
  assert.equal(parts[0].type, 'figure');
  assert.match(parts[0].value, /^\\begin\{tikzpicture\}/);
});

test('đổi \\immini thành chữ + hình', () => {
  const parts = splitLatexParts(String.raw`\immini{Cho tam giác $ABC$.}{\begin{tikzpicture}\draw (0,0)--(1,0);\end{tikzpicture}}`);

  assert.equal(parts.length, 2);
  assert.equal(parts[0].type, 'text');
  assert.equal(parts[0].value, 'Cho tam giác $ABC$.');
  assert.equal(parts[1].type, 'figure');
});

test('đổi \\heva và \\hoac sang dạng KaTeX', () => {
  const [part] = splitLatexParts(String.raw`Hệ $\heva{&x+y=1\\&x-y=3}$ hoặc $\hoac{&x=1\\&x=3}$`);

  assert.equal(part.type, 'text');
  assert.match(part.value, /\\begin\{cases\}x\+y=1\\\\x-y=3\\end\{cases\}/);
  assert.match(part.value, /\\left\[\\begin\{array\}\{l\}x=1\\\\x=3\\end\{array\}\\right\./);
});

test('bỏ môi trường căn giữa khi dán từ file .tex', () => {
  const [part] = splitLatexParts(String.raw`\begin{center}Nội dung\end{center}`);
  assert.equal(part.value, 'Nội dung');
});

test('văn bản không có hình trả về một phần chữ', () => {
  assert.deepEqual(splitLatexParts('Chỉ có $x^2$'), [{ type: 'text', value: 'Chỉ có $x^2$' }]);
});
