// Chuyển đề LaTeX (dạng phổ thông "Câu 1. ... A. ..." hoặc ex_test \begin{ex}\choice) thành câu hỏi.
// Đáp án đúng mặc định: trắc nghiệm A, đúng/sai Đúng, điền đáp số để trống để giáo viên kiểm tra lại.

const readGroup = (text, start) => {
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

const skipOptional = (text, start) => {
  if (text[start] !== '[') return start;
  const end = text.indexOf(']', start);
  return end < 0 ? start : end + 1;
};

const readCommandGroups = (text, name) => {
  const match = new RegExp(`\\\\${name}\\b`, 'i').exec(text);
  if (!match) return null;

  let index = skipOptional(text, match.index + match[0].length);
  const groups = [];
  while (index < text.length) {
    while (index < text.length && /\s/.test(text[index])) index += 1;
    if (text[index] === '[') { index = skipOptional(text, index); continue; }
    if (text[index] !== '{') break;
    const group = readGroup(text, index);
    if (!group) break;
    groups.push(group.value);
    index = group.end;
  }

  if (groups.length === 0) return null;
  return { groups, rest: text.slice(0, match.index) + text.slice(index) };
};

const extractCommand = (text, name) => {
  const found = readCommandGroups(text, name);
  if (!found) return { text, value: '' };
  return { text: found.rest, value: found.groups[0] };
};

const cleanOutsideMath = (text) => text
  .replace(/\\(?:begin|end)\{(?:center|flushleft|flushright)\}/g, '')
  .replace(/\\par\b/g, '\n\n')
  .replace(/\\\\/g, '\n')
  .replace(/\\%/g, '%')
  .replace(/\\\{/g, '{')
  .replace(/\\\}/g, '}')
  .replace(/\\(?:quad|qquad|,|;|!| )/g, ' ')
  .replace(/~/g, ' ')
  .replace(/[ \t]+\n/g, '\n')
  .replace(/[ \t]{2,}/g, ' ')
  .replace(/\n{3,}/g, '\n\n');

// Chỉ bỏ các lệnh định dạng ngoài công thức, giữ nguyên nội dung $...$ / $$...$$.
const cleanText = (text) => {
  let result = String(text ?? '');
  let previous;
  do {
    previous = result;
    result = result.replace(/\\(?:textbf|textit|emph|underline|text|textrm|textsf|texttt|mbox)\s*\{([^{}]*)\}/g, '$1');
  } while (result !== previous);

  return result
    .split(/(\$\$[\s\S]*?\$\$|\$[^$\n]*\$)/g)
    .map((part, index) => (index % 2 === 1 ? part : cleanOutsideMath(part)))
    .join('');
};

// Tìm các nhãn liên tiếp (A, B, C, D hoặc a, b, c, d) và cắt nội dung giữa chúng.
const findMarkedItems = (text, labels) => {
  const regexp = new RegExp(`(?:^|[\\s\\n])(${labels.join('|')})[.)]\\s+`, 'g');
  const marks = [];
  let expected = 0;
  let match;

  while ((match = regexp.exec(text))) {
    if (match[1] !== labels[expected]) continue;
    marks.push({ start: match.index + match[0].indexOf(match[1]), end: regexp.lastIndex });
    expected += 1;
    if (expected === labels.length) break;
  }

  if (marks.length < labels.length) return null;
  return {
    head: text.slice(0, marks[0].start).trim(),
    items: marks.map((mark, index) => {
      const end = index + 1 < marks.length ? marks[index + 1].start : text.length;
      return text.slice(mark.end, end).trim();
    })
  };
};

const splitAnswerSuffix = (text) => {
  const match = text.match(/[\s(\[]*(Đúng|Sai|Đ|S)[)\]]*\s*$/i);
  if (!match) return { text: text.trim(), value: true };
  return { text: text.slice(0, match.index).trim(), value: /^Đ/i.test(match[1]) };
};

const parsePoints = (value) => {
  const points = Number(String(value).replace(',', '.'));
  return Number.isFinite(points) && points > 0 ? Math.round(points * 100) / 100 : 1;
};

const normalizeDuration = (value) => {
  const minutes = Math.floor(Number(String(value).replace(',', '.')));
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
};

const normalizeGrade = (value) => {
  const grade = cleanText(value).trim().replace(/^(?:khối|lớp)\s*/i, '');
  return /^(?:[6-9]|1[0-2])$/.test(grade) ? grade : '';
};

// \dapan{Đ,S,Đ,S} / \dapan{Đúng, Sai, Đúng, Sai} / \dapan{1,0,1,0} cho câu đúng/sai.
const parseBooleanSequence = (value) => {
  const tokens = String(value).split(/[\s,;]+/).filter(Boolean);
  if (tokens.length !== 4) return null;

  const parsed = tokens.map((token) => {
    if (/^(đ|đúng|t|true|1)$/i.test(token)) return true;
    if (/^(s|sai|f|false|0)$/i.test(token)) return false;
    return null;
  });

  return parsed.every((item) => item !== null) ? parsed : null;
};

const parseBlock = (raw, index) => {
  let body = cleanText(raw);
  const id = `import-${Date.now().toString(36)}-${index}`;

  const explanation = extractCommand(body, 'loigiai');
  body = explanation.text;

  const pointsCommand = extractCommand(body, 'diem');
  body = pointsCommand.text;
  const points = parsePoints(pointsCommand.value);

  let correctAnswer = '';
  const shortAnswer = extractCommand(body, 'shortans');
  body = shortAnswer.text;
  if (shortAnswer.value) correctAnswer = cleanText(shortAnswer.value).trim();

  let answerLetter = '';
  let answerValues = null;
  const dapan = extractCommand(body, 'dapan');
  body = dapan.text;
  if (dapan.value) {
    const value = cleanText(dapan.value).trim();
    if (/^[A-D]$/i.test(value)) answerLetter = value.toUpperCase();
    else {
      answerValues = parseBooleanSequence(value);
      if (!correctAnswer && !answerValues) correctAnswer = value;
    }
  }

  const answerLine = /(?:^|\n)[ \t]*(?:Đáp án(?:\s+đúng)?|ĐA|Answer)[ \t]*[:.]?[ \t]*([A-D])\b[^\n]*/i;
  const answerMatch = body.match(answerLine);
  if (answerMatch) {
    answerLetter = answerMatch[1].toUpperCase();
    body = body.replace(answerLine, '\n');
  }

  const base = {
    id,
    points,
    correctAnswer,
    correctOption: 0,
    correctAnswers: [true, true, true, true],
    explanation: cleanText(explanation.value).trim(),
    geogebraId: '',
    attachments: []
  };

  let options = [];
  const choice = readCommandGroups(body, 'choice');
  if (choice && choice.groups.length >= 2) {
    const trueIndex = choice.groups.findIndex((group) => /\\True\b/i.test(group));
    if (trueIndex >= 0) answerLetter = String.fromCharCode(65 + trueIndex);
    options = choice.groups.map((group) => cleanText(group.replace(/\\True\b|\\False\b/gi, '')).trim());
    body = choice.rest;
  } else {
    const plain = findMarkedItems(body, ['A', 'B', 'C', 'D']);
    if (plain) {
      body = plain.head;
      options = plain.items;
    }
  }

  if (options.length >= 2) {
    return {
      ...base,
      type: 'multiple_choice',
      question: body.trim(),
      options,
      correctOption: answerLetter ? answerLetter.charCodeAt(0) - 65 : 0
    };
  }

  const choiceTF = readCommandGroups(body, 'choiceTF');
  if (choiceTF && choiceTF.groups.length >= 4) {
    const groups = choiceTF.groups.slice(0, 4);
    body = choiceTF.rest;
    return {
      ...base,
      type: 'true_false',
      question: body.trim(),
      options: groups.map((group) => cleanText(group.replace(/\\True\b|\\False\b/gi, '')).trim()),
      correctAnswers: answerValues || groups.map((group) => !/\\False\b/i.test(group))
    };
  }

  const plainTF = findMarkedItems(body, ['a', 'b', 'c', 'd']);
  if (plainTF) {
    const statements = plainTF.items.map(splitAnswerSuffix);
    return {
      ...base,
      type: 'true_false',
      question: plainTF.head,
      options: statements.map((statement) => statement.text),
      correctAnswers: answerValues || statements.map((statement) => statement.value)
    };
  }

  if (!correctAnswer) {
    const shortLine = /(?:^|\n)[ \t]*(?:Đáp số|Đáp án(?:\s+đúng)?|Kết quả)[ \t]*[:.]?[ \t]*([^\n]+)/i;
    const shortMatch = body.match(shortLine);
    if (shortMatch) {
      correctAnswer = cleanText(shortMatch[1]).trim();
      body = body.replace(shortLine, '\n');
    }
  }

  const question = body.trim();
  if (!question) return null;

  return {
    ...base,
    type: 'short_answer',
    question,
    options: [],
    correctAnswer: correctAnswer || answerLetter
  };
};

// Trả về { title, questions }; options giữ đúng số lựa chọn tìm được.
export function parseLatexExam(source = '') {
  let text = String(source ?? '').replace(/\r\n?/g, '\n');
  text = text.replace(/(^|[^\\])%.*$/gm, '$1');

  const docStart = text.indexOf('\\begin{document}');
  if (docStart >= 0) text = text.slice(docStart + '\\begin{document}'.length);
  const docEnd = text.indexOf('\\end{document}');
  if (docEnd >= 0) text = text.slice(0, docEnd);

  text = text
    .replace(/\\\\\[[^\]]*\]/g, '\n')
    .replace(/\\\[/g, () => '$$')
    .replace(/\\\]/g, () => '$$')
    .replace(/\\\(/g, '$')
    .replace(/\\\)/g, '$');

  const titleCommand = extractCommand(text, 'tieude');
  text = titleCommand.text;
  const gradeCommand = extractCommand(text, 'khoi');
  text = gradeCommand.text;
  const descriptionCommand = extractCommand(text, 'mota');
  text = descriptionCommand.text;
  const durationCommand = extractCommand(text, 'thoigian');
  text = durationCommand.text;

  const metadata = {
    title: cleanText(titleCommand.value).trim(),
    grade: normalizeGrade(gradeCommand.value),
    description: cleanText(descriptionCommand.value).trim(),
    durationMinutes: durationCommand.value ? normalizeDuration(durationCommand.value) : null
  };

  const exRegexp = /\\begin\{(?:ex|bt|vd)\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{(?:ex|bt|vd)\}/g;
  const exBlocks = [...text.matchAll(exRegexp)].map((match) => match[1]);

  const toQuestions = (blocks) => blocks.map((block, index) => parseBlock(block, index)).filter(Boolean);

  if (exBlocks.length > 0) {
    return { ...metadata, questions: toQuestions(exBlocks) };
  }

  const cleaned = cleanText(text);
  const marks = [];
  const questionRegexp = /(?:^|\n)[ \t]*(?:Câu|Bài|Question)\s*(\d+)\s*[.:)]\s*/gi;
  let match;
  while ((match = questionRegexp.exec(cleaned))) marks.push({ start: match.index, end: questionRegexp.lastIndex });

  if (marks.length === 0) {
    const only = cleaned.trim();
    return { ...metadata, questions: only ? toQuestions([only]) : [] };
  }

  const head = cleaned.slice(0, marks[0].start).trim();
  const title = head && head.length <= 150 ? head.split('\n')[0].trim() : '';
  const blocks = marks.map((mark, index) => cleaned.slice(mark.end, index + 1 < marks.length ? marks[index + 1].start : cleaned.length));

  return { ...metadata, title: metadata.title || title, questions: toQuestions(blocks) };
}
