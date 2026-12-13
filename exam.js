const QUESTION_TYPES = ['multiple_choice', 'true_false', 'short_answer'];

const normalize = (value) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, '');

const normalizePoints = (value) => {
  const points = Number(value);
  return Number.isFinite(points) && points > 0 ? Math.round(points * 100) / 100 : 1;
};

const getQuestionPoints = (question) => normalizePoints(question?.points);

const getCorrectStatements = (question) => {
  if (Array.isArray(question.correctAnswers) && question.correctAnswers.length === 4) {
    return question.correctAnswers;
  }
  return [true, true, true, true];
};

const countCorrectStatements = (question, answer) => {
  if (!Array.isArray(answer)) return 0;
  return getCorrectStatements(question).reduce(
    (count, correct, idx) => count + (normalize(answer[idx]) === (correct ? 'true' : 'false') ? 1 : 0),
    0
  );
};

const isAnswerCorrect = (question, answer) => {
  if (question.type === 'multiple_choice') {
    return normalize(answer) === String.fromCharCode(97 + Number(question.correctOption || 0));
  }
  if (question.type === 'true_false') {
    return countCorrectStatements(question, answer) === 4;
  }
  return normalize(answer) === normalize(question.correctAnswer);
};

const gradeExam = (questions, answers) => {
  const submitted = new Map();
  (Array.isArray(answers) ? answers : []).forEach((answer) => {
    submitted.set(Number(answer?.questionIndex), answer?.userAnswer);
  });

  const gradedAnswers = (questions || []).map((question, questionIndex) => {
    const userAnswer = submitted.has(questionIndex) ? submitted.get(questionIndex) : '';
    const isCorrect = isAnswerCorrect(question, userAnswer);
    return {
      questionIndex,
      userAnswer,
      isCorrect,
      ...(question.type === 'true_false'
        ? { statementsCorrect: countCorrectStatements(question, userAnswer) }
        : {})
    };
  });

  const earned = gradedAnswers.reduce(
    (sum, answer, questionIndex) => sum + (answer.isCorrect ? getQuestionPoints(questions[questionIndex]) : 0),
    0
  );
  const totalPoints = (questions || []).reduce((sum, question) => sum + getQuestionPoints(question), 0);

  return {
    answers: gradedAnswers,
    score: Math.round(earned * 100) / 100,
    totalPoints: Math.round(totalPoints * 100) / 100,
    totalQuestions: (questions || []).length
  };
};

const normalizeAttachments = (value) => (
  Array.isArray(value)
    ? value
        .filter((item) => item && String(item.url || '').trim())
        .map((item) => ({
          url: String(item.url).trim(),
          name: String(item.name || '').trim(),
          type: String(item.type || '').trim()
        }))
    : []
);

const normalizeQuestions = (questions) => {
  if (!Array.isArray(questions) || questions.length === 0) return null;

  const cleaned = [];
  for (const raw of questions) {
    if (!raw || !String(raw.question || '').trim()) return null;

    const type = QUESTION_TYPES.includes(raw.type) ? raw.type : 'multiple_choice';
    const options = Array.isArray(raw.options) ? raw.options.map((option) => String(option ?? '').trim()) : [];

    if (type === 'multiple_choice' && options.filter(Boolean).length < 2) return null;
    if (type === 'true_false' && options.filter(Boolean).length !== 4) return null;
    if (type === 'short_answer' && !String(raw.correctAnswer || '').trim()) return null;

    const rawCorrectOption = Number(raw.correctOption) || 0;
    const correctOption = type === 'multiple_choice'
      ? Math.min(Math.max(0, rawCorrectOption), Math.max(0, options.length - 1))
      : 0;

    cleaned.push({
      id: raw.id ? String(raw.id) : undefined,
      type,
      points: normalizePoints(raw.points),
      question: String(raw.question).trim(),
      options,
      correctOption,
      correctAnswer: String(raw.correctAnswer || '').trim(),
      correctAnswers: Array.isArray(raw.correctAnswers) && raw.correctAnswers.length === 4
        ? raw.correctAnswers.map(Boolean)
        : [true, true, true, true],
      explanation: String(raw.explanation || '').trim(),
      geogebraId: String(raw.geogebraId || '').trim(),
      attachments: normalizeAttachments(raw.attachments)
    });
  }

  return cleaned;
};

const sanitizeQuestion = (question) => ({
  id: question.id,
  type: question.type,
  points: question.points,
  question: question.question,
  options: Array.isArray(question.options) ? question.options : [],
  geogebraId: question.geogebraId || '',
  attachments: Array.isArray(question.attachments) ? question.attachments : []
});

const normalizeDurationMinutes = (value) => {
  const minutes = Math.floor(Number(value));
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
};

module.exports = {
  countCorrectStatements,
  gradeExam,
  isAnswerCorrect,
  normalizeDurationMinutes,
  normalizePoints,
  normalizeQuestions,
  sanitizeQuestion
};
