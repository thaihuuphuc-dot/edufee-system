import React, { useState } from 'react';
import { CheckCircle2, XCircle, HelpCircle, RefreshCw } from 'lucide-react';
import MathText from './MathText';

const normalize = (value) => String(value ?? '').trim().toLowerCase();

const optionButtonClass = (isSubmitted, isSelected, isCorrectOption) => {
  if (isSubmitted && isCorrectOption) {
    return 'bg-emerald-50 border-emerald-500 text-emerald-700 font-semibold dark:bg-emerald-600/30 dark:text-emerald-300';
  }
  if (isSubmitted && isSelected) {
    return 'bg-rose-50 border-rose-500 text-rose-700 dark:bg-rose-600/30 dark:text-rose-300';
  }
  if (!isSubmitted && isSelected) {
    return 'bg-indigo-600 border-indigo-500 text-white font-medium';
  }
  return 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 dark:bg-slate-700/50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700';
};

const getTrueFalseAnswers = (quiz) => {
  if (Array.isArray(quiz.correctAnswers) && quiz.correctAnswers.length === 4) {
    return quiz.correctAnswers;
  }
  return [true, true, true, true];
};

const isAnswerComplete = (quiz, answer) => {
  if (quiz.type === 'true_false') {
    return Array.isArray(answer) && answer.length === 4 && answer.every(Boolean);
  }
  return Boolean(answer);
};

const countCorrectStatements = (quiz, answer) => {
  if (!Array.isArray(answer)) return 0;
  return getTrueFalseAnswers(quiz).reduce((count, correct, idx) => {
    return count + (normalize(answer[idx]) === (correct ? 'true' : 'false') ? 1 : 0);
  }, 0);
};

export default function QuizInteractive({ quizzes, postId }) {
  const [userAnswers, setUserAnswers] = useState({});
  const [submitted, setSubmitted] = useState({});
  const [studentName, setStudentName] = useState(() => {
    try { return localStorage.getItem('edufee_student_name') || ''; } catch { return ''; }
  });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  if (!quizzes || quizzes.length === 0) return null;

  const isCorrectAnswer = (quiz, answer) => {
    if (quiz.type === 'multiple_choice') {
      return normalize(answer) === String.fromCharCode(97 + Number(quiz.correctOption || 0));
    }
    if (quiz.type === 'true_false') {
      return countCorrectStatements(quiz, answer) === 4;
    }
    return normalize(answer) === normalize(quiz.correctAnswer);
  };

  const handleSelect = (quizId, val) => {
    if (submitted[quizId]) return;
    setUserAnswers(prev => ({ ...prev, [quizId]: val }));
  };

  const handleStatementSelect = (quizId, statementIdx, val) => {
    if (submitted[quizId]) return;
    setUserAnswers(prev => {
      const answers = Array.isArray(prev[quizId]) ? [...prev[quizId]] : ['', '', '', ''];
      answers[statementIdx] = val;
      return { ...prev, [quizId]: answers };
    });
  };

  const handleCheck = (quizId) => {
    setSubmitted(prev => ({ ...prev, [quizId]: true }));
  };

  const handleReset = (quizId) => {
    setUserAnswers(prev => ({ ...prev, [quizId]: '' }));
    setSubmitted(prev => ({ ...prev, [quizId]: false }));
  };

  const handleSaveSubmission = async () => {
    if (!postId) {
      setSaveMessage('Không xác định được bài viết để lưu.');
      return;
    }
    if (!studentName.trim()) {
      setSaveMessage('Vui lòng nhập tên học sinh trước khi lưu bài.');
      return;
    }
    const incomplete = quizzes.findIndex((q, idx) => {
      const qId = q.id || q._id || String(idx);
      return !isAnswerComplete(q, userAnswers[qId]);
    });
    if (incomplete >= 0) {
      setSaveMessage(`Câu ${incomplete + 1} chưa trả lời đầy đủ.`);
      return;
    }

    const answers = quizzes.map((q, idx) => {
      const qId = q.id || q._id || String(idx);
      const answer = userAnswers[qId];
      return {
        questionIndex: idx,
        userAnswer: answer,
        isCorrect: isCorrectAnswer(q, answer),
        ...(q.type === 'true_false' ? { statementsCorrect: countCorrectStatements(q, answer) } : {})
      };
    });
    const score = answers.filter((a) => a.isCorrect).length;

    setSaving(true);
    setSaveMessage('');
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId,
          studentName: studentName.trim(),
          answers,
          score,
          totalQuestions: quizzes.length
        })
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.message || 'Không lưu được bài làm.');
      try { localStorage.setItem('edufee_student_name', studentName.trim()); } catch { /* bỏ qua nơi chặn localStorage */ }
      setSaveMessage(`✅ Đã lưu bài của ${studentName.trim()}: ${score}/${quizzes.length} câu đúng.`);
    } catch (error) {
      setSaveMessage(`⚠️ ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 border-t border-slate-200 dark:border-slate-700 pt-5">
      <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
        <HelpCircle className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
        Bài tập Luyện tập Tương tác ({quizzes.length} câu)
      </h4>

      {postId && (
        <>
          <div className="mb-4 flex flex-col sm:flex-row sm:items-end gap-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 p-3">
            <label className="text-xs font-semibold text-indigo-800 dark:text-indigo-300 flex-1">
              Tên học sinh
              <input
                type="text"
                value={studentName}
                onChange={(e) => { setStudentName(e.target.value); setSaveMessage(''); }}
                placeholder="Nhập họ tên học sinh để lưu bài làm..."
                className="mt-1 w-full bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </label>
            <button
              type="button"
              onClick={handleSaveSubmission}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition"
            >
              {saving ? 'Đang lưu...' : '💾 Lưu bài làm'}
            </button>
          </div>
          {saveMessage && (
            <p className={`mb-3 text-xs font-medium ${saveMessage.startsWith('✅') ? 'text-emerald-600 dark:text-emerald-400' : saveMessage.startsWith('⚠️') ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
              {saveMessage}
            </p>
          )}
        </>
      )}

      <div className="space-y-4">
        {quizzes.map((q, idx) => {
          const qId = q.id || q._id || String(idx);
          const isSubmitted = submitted[qId];
          const rawAnswer = userAnswers[qId];
          const userAns = rawAnswer || '';
          const isCorrect = isCorrectAnswer(q, rawAnswer);
          const correctCount = countCorrectStatements(q, rawAnswer);
          const answered = isAnswerComplete(q, rawAnswer);
          const trueFalseAnswers = getTrueFalseAnswers(q);
          const statements = q.options?.length === 4 ? q.options : ['', '', '', ''];

          return (
            <div key={qId} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="font-medium text-slate-800 dark:text-slate-200 text-sm">
                  <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-1.5">Câu {idx + 1}:</span>
                  <MathText text={q.question} />
                </div>
                {isSubmitted && (
                  isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Chính xác
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/30">
                      <XCircle className="w-3.5 h-3.5" />
                      {q.type === 'true_false' ? `Đúng ${correctCount}/4 ý` : 'Chưa đúng'}
                    </span>
                  )
                )}
              </div>

              {/* Dạng 1: Trắc nghiệm (Multiple Choice) */}
              {q.type === 'multiple_choice' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {q.options?.map((opt, oIdx) => {
                    const optKey = String.fromCharCode(65 + oIdx); // A, B, C, D
                    const isSelected = userAns === optKey;
                    const isCorrectOption = normalize(optKey) === normalize(q.correctAnswer) ||
                      oIdx === Number(q.correctOption || 0);

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={isSubmitted}
                        onClick={() => handleSelect(qId, optKey)}
                        className={`text-left px-3.5 py-2.5 rounded-lg border text-xs transition duration-150 flex items-center gap-2 ${optionButtonClass(isSubmitted, isSelected, isCorrectOption)}`}
                      >
                        <span className="w-5 h-5 rounded-full bg-slate-900/10 dark:bg-slate-900/40 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                          {optKey}
                        </span>
                        <MathText text={opt} />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Dạng 2: Điền đáp số (Short Answer) */}
              {q.type === 'short_answer' && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    disabled={isSubmitted}
                    placeholder="Nhập kết quả/đáp số..."
                    value={userAns}
                    onChange={(e) => handleSelect(qId, e.target.value)}
                    className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 disabled:opacity-70"
                  />
                </div>
              )}

              {/* Dạng 3: Đúng / Sai 4 ý theo format Bộ GD&ĐT */}
              {q.type === 'true_false' && (
                <div className="space-y-2 pt-1">
                  {statements.map((statement, sIdx) => {
                    const selected = Array.isArray(rawAnswer) ? rawAnswer[sIdx] : '';
                    const correctValue = trueFalseAnswers[sIdx] ? 'true' : 'false';

                    return (
                      <div key={sIdx} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-2.5 space-y-2">
                        <div className="flex gap-2 text-xs text-slate-800 dark:text-slate-200">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400">{'abcd'[sIdx]})</span>
                          <MathText text={statement} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {[{ value: 'true', label: 'Đúng' }, { value: 'false', label: 'Sai' }].map((opt) => {
                            const isSelected = selected === opt.value;
                            const isCorrectOption = correctValue === opt.value;

                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={isSubmitted}
                                onClick={() => handleStatementSelect(qId, sIdx, opt.value)}
                                className={`justify-center px-2 py-1.5 rounded-md border text-[11px] transition duration-150 ${optionButtonClass(isSubmitted, isSelected, isCorrectOption)}`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700/40">
                {!isSubmitted ? (
                  <button
                    type="button"
                    disabled={!answered}
                    onClick={() => handleCheck(qId)}
                    className="ml-auto px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition"
                  >
                    Kiểm tra đáp án
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleReset(qId)}
                    className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-white transition"
                  >
                    <RefreshCw className="w-3 h-3" /> Làm lại
                  </button>
                )}
              </div>

              {isSubmitted && q.explanation && (
                <div className="mt-2 p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 text-xs text-indigo-900 dark:text-indigo-200">
                  <strong className="text-indigo-600 dark:text-indigo-400 block mb-1">💡 Lời giải chi tiết:</strong>
                  <MathText text={q.explanation} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
