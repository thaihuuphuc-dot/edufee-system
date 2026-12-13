import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLatexExam } from './latex-import.js';

test('đọc đề phổ thông "Câu 1. A. B. C. D." và đáp án', () => {
  const { title, questions } = parseLatexExam(String.raw`
ĐỀ KIỂM TRA GIỮA KỲ 1

Câu 1. Cho hàm số $y=x^2$. Tập xác định là
A. $\mathbb{R}$
B. $(0;+\infty)$
C. $[0;+\infty)$
D. $\varnothing$
Đáp án: B

Câu 2. Tính $\int_0^1 x\,dx$
\[ \frac{1}{2} \]
Đáp số: 1/2
`);

  assert.equal(title, 'ĐỀ KIỂM TRA GIỮA KỲ 1');
  assert.equal(questions.length, 2);

  const [mc, short] = questions;
  assert.equal(mc.type, 'multiple_choice');
  assert.equal(mc.question, String.raw`Cho hàm số $y=x^2$. Tập xác định là`);
  assert.deepEqual(mc.options, [String.raw`$\mathbb{R}$`, String.raw`$(0;+\infty)$`, String.raw`$[0;+\infty)$`, String.raw`$\varnothing$`]);
  assert.equal(mc.correctOption, 1);

  assert.equal(short.type, 'short_answer');
  assert.equal(short.correctAnswer, '1/2');
  assert.match(short.question, /\\frac\{1\}\{2\}/);
});

test('đọc khối ex_test \\choice với \\True và \\loigiai', () => {
  const { questions } = parseLatexExam(String.raw`
\begin{ex}
Cho $2x=4$. Nghiệm là
\choice{$x=1$}{\True $x=2$}{$x=3$}{$x=4$}
\loigiai{Ta có $x=2$.}
\end{ex}
`);

  assert.equal(questions.length, 1);
  assert.equal(questions[0].type, 'multiple_choice');
  assert.equal(questions[0].correctOption, 1);
  assert.equal(questions[0].options[1], '$x=2$');
  assert.equal(questions[0].explanation, String.raw`Ta có $x=2$.`);
});

test('đọc \\choiceTF bốn ý đúng/sai', () => {
  const { questions } = parseLatexExam(String.raw`
\begin{ex}
Xét các mệnh đề sau
\choiceTF{\True $2>1$}{$1>2$}{\False $0>1$}{$3>2$}
\end{ex}
`);

  assert.equal(questions[0].type, 'true_false');
  assert.deepEqual(questions[0].correctAnswers, [true, true, false, true]);
  assert.equal(questions[0].options.length, 4);
});

test('đọc bốn ý a) b) c) d) kèm Đúng/Sai ở cuối', () => {
  const { questions } = parseLatexExam(String.raw`
Câu 3. Xét tính đúng sai
a) $1+1=2$ Đúng
b) $1+1=3$ Sai
c) $2$ là số nguyên tố (Đúng)
d) $4$ là số lẻ (Sai)
`);

  assert.equal(questions[0].type, 'true_false');
  assert.deepEqual(questions[0].correctAnswers, [true, false, true, false]);
  assert.deepEqual(questions[0].options, ['$1+1=2$', '$1+1=3$', '$2$ là số nguyên tố', '$4$ là số lẻ']);
});

test('đọc đáp án và điểm bằng \\dapan và \\diem', () => {
  const { questions } = parseLatexExam(String.raw`
Câu 1. Cho $2x=4$. Nghiệm là
A. $x=1$
B. $x=2$
C. $x=3$
D. $x=4$
\dapan{B}
\diem{2.5}

Câu 2. Xét các mệnh đề
a) $2$ là số nguyên tố
b) $1>2$
c) $0$ là số chẵn
d) $3^2=6$
\dapan{Đ,S,Đ,S}
\diem{1.5}

Câu 3. Tính $\int_0^1 x\,dx$
\shortans{\frac{1}{2}}
\diem{2}
`);

  assert.equal(questions.length, 3);
  assert.equal(questions[0].correctOption, 1);
  assert.equal(questions[0].points, 2.5);
  assert.deepEqual(questions[1].correctAnswers, [true, false, true, false]);
  assert.equal(questions[1].points, 1.5);
  assert.equal(questions[2].correctAnswer, String.raw`\frac{1}{2}`);
  assert.equal(questions[2].points, 2);
});

test('đọc "Đáp án đúng" và 4 giá trị đúng/sai dạng Đúng/Sai', () => {
  const { questions } = parseLatexExam(String.raw`
Câu 1. Chọn đáp án đúng
A. Sai
B. Đúng
C. Sai
D. Sai
Đáp án đúng: B
\diem{1}

Câu 2. Xét các mệnh đề
a) Ý một
b) Ý hai
c) Ý ba
d) Ý bốn
\dapan{Đúng,Sai,Đúng,Sai}
\diem{2}
`);

  assert.equal(questions[0].correctOption, 1);
  assert.equal(questions[0].points, 1);
  assert.deepEqual(questions[1].correctAnswers, [true, false, true, false]);
  assert.equal(questions[1].points, 2);
});

test('đọc tiêu đề, khối, mô tả và thời gian từ code', () => {
  const result = parseLatexExam(String.raw`
\tieude{KIỂM TRA 45 PHÚT}
\khoi{8}
\mota{Ôn tập chương 1}
\thoigian{45}

Câu 1. Chọn đáp án đúng
A. Sai
B. Đúng
C. Sai
D. Sai
\dapan{B}
\diem{1}
`);

  assert.equal(result.title, 'KIỂM TRA 45 PHÚT');
  assert.equal(result.grade, '8');
  assert.equal(result.description, 'Ôn tập chương 1');
  assert.equal(result.durationMinutes, 45);
  assert.equal(result.questions.length, 1);
  assert.equal(result.questions[0].correctOption, 1);
  assert.equal(parseLatexExam(String.raw`\khoi{5}`).grade, '');
});

test('trả về rỗng khi không có nội dung', () => {
  assert.deepEqual(parseLatexExam('   '), {
    title: '',
    grade: '',
    description: '',
    durationMinutes: null,
    questions: []
  });
});

test('giữ nguyên khối TikZ khi import đề', () => {
  const { questions } = parseLatexExam(String.raw`
Câu 1. Cho hình vẽ
\begin{tikzpicture}
\draw (0,0)--(2,1);
\end{tikzpicture}
Tính độ dài đoạn thẳng.
`);

  assert.equal(questions[0].type, 'short_answer');
  assert.match(questions[0].question, /\\begin\{tikzpicture\}/);
  assert.match(questions[0].question, /\\end\{tikzpicture\}/);
});
