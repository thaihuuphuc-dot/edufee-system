const test = require('node:test');
const assert = require('node:assert/strict');
const { gradeExam, normalizeDurationMinutes, normalizeQuestions, sanitizeQuestion } = require('./exam');

const multipleChoice = {
  type: 'multiple_choice',
  question: '1 + 1 = ?',
  options: ['1', '2', '3', '4'],
  correctOption: 1
};

const trueFalse = {
  type: 'true_false',
  question: 'Xét các mệnh đề',
  options: ['a', 'b', 'c', 'd'],
  correctAnswers: [true, false, true, false]
};

const shortAnswer = {
  type: 'short_answer',
  question: 'Nghiệm của x + 1 = 3',
  correctAnswer: 'x=2'
};

test('gradeExam chấm trắc nghiệm, đúng sai và điền đáp số', () => {
  const result = gradeExam([multipleChoice, trueFalse, shortAnswer], [
    { questionIndex: 0, userAnswer: 'B' },
    { questionIndex: 1, userAnswer: ['true', 'false', 'true', 'true'] },
    { questionIndex: 2, userAnswer: ' X = 2 ' }
  ]);

  assert.equal(result.totalQuestions, 3);
  assert.equal(result.score, 2);
  assert.equal(result.answers[0].isCorrect, true);
  assert.equal(result.answers[1].isCorrect, false);
  assert.equal(result.answers[1].statementsCorrect, 3);
  assert.equal(result.answers[2].isCorrect, true);
});

test('gradeExam trả 0 điểm khi học sinh bỏ trống', () => {
  const result = gradeExam([multipleChoice], []);
  assert.equal(result.score, 0);
  assert.equal(result.answers[0].userAnswer, '');
});

test('gradeExam chấm điểm theo trọng số từng câu', () => {
  const result = gradeExam([
    { ...multipleChoice, points: 2.5 },
    { ...trueFalse, points: 1 },
    { ...shortAnswer, points: 0.5 }
  ], [
    { questionIndex: 0, userAnswer: 'B' },
    { questionIndex: 1, userAnswer: ['true', 'false', 'true', 'false'] },
    { questionIndex: 2, userAnswer: 'sai' }
  ]);

  assert.equal(result.score, 3.5);
  assert.equal(result.totalPoints, 4);
  assert.equal(result.totalQuestions, 3);
});

test('normalizeQuestions loại bỏ đề không hợp lệ và chuẩn hóa dữ liệu', () => {
  assert.equal(normalizeQuestions([]), null);
  assert.equal(normalizeQuestions([{ type: 'multiple_choice', question: '  ' }]), null);
  assert.equal(normalizeQuestions([{ type: 'true_false', question: 'Xét', options: ['a', '', 'c', 'd'] }]), null);
  assert.equal(normalizeQuestions([{ type: 'short_answer', question: 'Tính' }]), null);

  const cleaned = normalizeQuestions([{
    id: 'q1',
    type: 'multiple_choice',
    points: '2.5',
    question: '  1 + 1 = ?  ',
    options: [' 1 ', ' 2 '],
    correctOption: 9,
    geogebraId: '  m7v2wz8x  ',
    attachments: [{ url: ' https://x/a.png ', name: ' a.png ', type: 'image/png' }, { name: 'no-url' }]
  }]);

  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].points, 2.5);
  assert.equal(cleaned[0].question, '1 + 1 = ?');
  assert.equal(cleaned[0].correctOption, 1);
  assert.equal(cleaned[0].geogebraId, 'm7v2wz8x');
  assert.deepEqual(cleaned[0].attachments, [{ url: 'https://x/a.png', name: 'a.png', type: 'image/png' }]);
});

test('sanitizeQuestion ẩn đáp án trước khi trả đề cho học sinh', () => {
  const safe = sanitizeQuestion({
    ...multipleChoice,
    explanation: 'Vì 1 + 1 = 2',
    correctAnswers: [true, true, true, true]
  });

  assert.deepEqual(Object.keys(safe).sort(), ['attachments', 'geogebraId', 'id', 'options', 'points', 'question', 'type']);
  assert.equal(safe.correctOption, undefined);
  assert.equal(safe.correctAnswer, undefined);
  assert.equal(safe.explanation, undefined);
});

test('normalizeDurationMinutes chỉ nhận số phút dương, còn lại là không giới hạn', () => {
  assert.equal(normalizeDurationMinutes('15'), 15);
  assert.equal(normalizeDurationMinutes(7.9), 7);
  assert.equal(normalizeDurationMinutes(0), 0);
  assert.equal(normalizeDurationMinutes(-5), 0);
  assert.equal(normalizeDurationMinutes('abc'), 0);
  assert.equal(normalizeDurationMinutes(undefined), 0);
});
