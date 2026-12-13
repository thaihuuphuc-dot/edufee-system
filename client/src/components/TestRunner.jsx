import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import MathText from './MathText';
import GeoGebraEmbed from './GeoGebraEmbed';
import Attachments from './Attachments';

const normalize = (value) => String(value ?? '').trim().toLowerCase();
const formatPoints = (value) => Number(Number(value || 0).toFixed(2));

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

const getTrueFalseAnswers = (question) => {
  if (Array.isArray(question.correctAnswers) && question.correctAnswers.length === 4) {
    return question.correctAnswers;
  }
  return [true, true, true, true];
};

const isAnswerComplete = (question, answer) => {
  if (question.type === 'true_false') {
    return Array.isArray(answer) && answer.length === 4 && answer.every(Boolean);
  }
  return Boolean(answer && String(answer).trim());
};

const countCorrectStatements = (question, answer) => {
  if (!Array.isArray(answer)) return 0;
  return getTrueFalseAnswers(question).reduce(
    (count, correct, idx) => count + (normalize(answer[idx]) === (correct ? 'true' : 'false') ? 1 : 0),
    0
  );
};

export default function TestRunner({ questions = [], examId, examTitle = '', durationMinutes = 0, preview = false }) {
  const totalSeconds = Math.max(0, Math.floor(Number(durationMinutes) || 0) * 60);
  const [userAnswers, setUserAnswers] = useState({});
  const [studentName, setStudentName] = useState(() => {
    try { return localStorage.getItem('edufee_student_name') || ''; } catch { return ''; }
  });
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [timeUp, setTimeUp] = useState(false);

  useEffect(() => {
    setUserAnswers({});
    setResult(null);
    setMessage('');
    setSecondsLeft(totalSeconds);
    setTimeUp(false);
  }, [examId, totalSeconds]);

  // Đồng hồ bắt đầu khi học sinh đã có tên; hết giờ thì tự nộp.
  // shortcut: đếm giờ phía client nên có thể bị vượt qua bằng cách sửa JS; nâng cấp đếm giờ phía server khi cần chống gian lận.
  useEffect(() => {
    if (preview || result || timeUp || totalSeconds <= 0 || !studentName.trim() || questions.length === 0) return;
    if (secondsLeft <= 0) {
      setTimeUp(true);
      handleSubmit(true);
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, preview, result, timeUp, totalSeconds, studentName, questions.length]);

  if (!questions || questions.length === 0) return null;

  const submitted = Boolean(result);
  const locked = submitted || timeUp;
  const reviewQuestions = result?.review || questions;
  const answeredCount = questions.filter((question, idx) => isAnswerComplete(question, userAnswers[question.id || question._id || idx])).length;
  const allAnswered = answeredCount === questions.length;
  const resultTotalPoints = Number(result?.totalPoints) || Number(result?.totalQuestions) || 0;
  const resultCorrectCount = (result?.answers || []).filter((answer) => answer.isCorrect).length;

  const handleSelect = (questionId, value) => {
    if (locked) return;
    setUserAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleStatementSelect = (questionId, statementIdx, value) => {
    if (locked) return;
    setUserAnswers((prev) => {
      const answers = Array.isArray(prev[questionId]) ? [...prev[questionId]] : ['', '', '', ''];
      answers[statementIdx] = value;
      return { ...prev, [questionId]: answers };
    });
  };

  const handleRetry = () => {
    setUserAnswers({});
    setResult(null);
    setMessage('');
    setSecondsLeft(totalSeconds);
    setTimeUp(false);
  };

  const handleSubmit = async (auto = false) => {
    if (!examId) {
      setMessage('Không xác định được bài kiểm tra để nộp.');
      return;
    }
    if (!studentName.trim()) {
      setMessage('Vui lòng nhập tên học sinh trước khi nộp bài.');
      return;
    }
    if (!auto && !allAnswered) {
      setMessage(`Còn ${questions.length - answeredCount} câu chưa trả lời.`);
      return;
    }

    setSaving(true);
    setMessage('');
    try {
      const answers = questions.map((question, idx) => ({
        questionIndex: idx,
        userAnswer: userAnswers[question.id || question._id || idx] ?? ''
      }));
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examId, studentName: studentName.trim(), answers })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Không lưu được bài làm.');

      try { localStorage.setItem('edufee_student_name', studentName.trim()); } catch { /* bỏ qua nơi chặn localStorage */ }
      setResult({ ...data.data, review: data.review || questions });
      setMessage('');
    } catch (error) {
      setMessage(`⚠️ ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          📝 {examTitle || 'Bài kiểm tra'} ({questions.length} câu)
        </h4>
        {!preview && totalSeconds > 0 && !result && (
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${secondsLeft <= 60
            ? 'bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-600/50'
            : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600'}`}>
            ⏱️ {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
          </span>
        )}
        {preview && (
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-600/40">
            Xem trước đề
          </span>
        )}
      </div>

      {!preview && (
        <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 p-3">
          <label className="text-xs font-semibold text-indigo-800 dark:text-indigo-300 block">
            Tên học sinh
            <input
              type="text"
              value={studentName}
              disabled={locked}
              onChange={(e) => { setStudentName(e.target.value); setMessage(''); }}
              placeholder="Nhập họ tên học sinh để nộp bài..."
              className="mt-1 w-full bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 disabled:opacity-70"
            />
          </label>
        </div>
      )}

      {result && (
        <div className={`rounded-xl p-4 border ${result.score === result.totalQuestions ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-700' : 'bg-indigo-50 border-indigo-300 dark:bg-indigo-950/40 dark:border-indigo-700'}`}>
          <p className="font-bold text-slate-900 dark:text-slate-100">
            ✅ Đã nộp bài của {result.studentName}: {result.score}/{resultTotalPoints} điểm
            {resultTotalPoints > 0 && ` (${Math.round((result.score / resultTotalPoints) * 100)}%)`}
            {result.totalQuestions > 0 && ` · ${resultCorrectCount}/${result.totalQuestions} câu đúng`}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
          >
            <RefreshCw className="w-3 h-3" /> Làm lại
          </button>
        </div>
      )}

      <div className="space-y-4">
        {questions.map((submittedQuestion, idx) => {
          const questionId = submittedQuestion.id || submittedQuestion._id || String(idx);
          const question = submitted ? (reviewQuestions[idx] || submittedQuestion) : submittedQuestion;
          const rawAnswer = userAnswers[questionId];
          const graded = result?.answers?.[idx];
          const isCorrect = Boolean(graded?.isCorrect);
          const correctCount = countCorrectStatements(question, rawAnswer);
          const statements = question.options?.length === 4 ? question.options : ['', '', '', ''];

          return (
            <div key={questionId} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="font-medium text-slate-800 dark:text-slate-200 text-sm leading-relaxed flex items-start gap-1.5">
                  <span className="font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">Câu {idx + 1}:</span>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap bg-slate-200 dark:bg-slate-700/60 px-1.5 py-0.5 rounded-full mt-0.5">
                    {formatPoints(question.points || 1)}đ
                  </span>
                  <div className="min-w-0 flex-1">
                    <MathText text={question.question} className="block!" />
                  </div>
                </div>
                {submitted && (
                  isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Chính xác
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/30">
                      <XCircle className="w-3.5 h-3.5" />
                      {question.type === 'true_false' ? `Đúng ${correctCount}/4 ý` : 'Chưa đúng'}
                    </span>
                  )
                )}
              </div>

              {question.geogebraId && <GeoGebraEmbed materialId={question.geogebraId} />}

              {question.attachments?.length > 0 && (
                <div className="pt-1">
                  <Attachments attachments={question.attachments} />
                </div>
              )}

              {question.type === 'multiple_choice' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {question.options?.map((opt, oIdx) => {
                    const optKey = String.fromCharCode(65 + oIdx);
                    const isSelected = rawAnswer === optKey;
                    const isCorrectOption = submitted && (
                      oIdx === Number(question.correctOption || 0) ||
                      normalize(optKey) === normalize(question.correctAnswer)
                    );

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={locked}
                        onClick={() => handleSelect(questionId, optKey)}
                        className={`text-left px-3.5 py-2.5 rounded-lg border text-xs transition duration-150 flex items-center gap-2 ${optionButtonClass(submitted, isSelected, isCorrectOption)}`}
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

              {question.type === 'short_answer' && (
                <div className="space-y-1.5 pt-1">
                  <input
                    type="text"
                    disabled={locked}
                    placeholder="Nhập kết quả/đáp số..."
                    value={rawAnswer || ''}
                    onChange={(e) => handleSelect(questionId, e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 disabled:opacity-70"
                  />
                  {submitted && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                      Đáp án đúng: <MathText text={question.correctAnswer} />
                    </p>
                  )}
                </div>
              )}

              {question.type === 'true_false' && (
                <div className="space-y-2 pt-1">
                  {statements.map((statement, sIdx) => {
                    const selected = Array.isArray(rawAnswer) ? rawAnswer[sIdx] : '';
                    const correctValue = submitted ? (getTrueFalseAnswers(question)[sIdx] ? 'true' : 'false') : null;

                    return (
                      <div key={sIdx} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-2.5 space-y-2">
                        <div className="flex gap-2 text-xs text-slate-800 dark:text-slate-200">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400">{'abcd'[sIdx]})</span>
                          <MathText text={statement} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {[{ value: 'true', label: 'Đúng' }, { value: 'false', label: 'Sai' }].map((opt) => {
                            const isSelected = selected === opt.value;
                            const isCorrectOption = submitted && correctValue === opt.value;

                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={locked}
                                onClick={() => handleStatementSelect(questionId, sIdx, opt.value)}
                                className={`justify-center px-2 py-1.5 rounded-md border text-[11px] transition duration-150 ${optionButtonClass(submitted, isSelected, isCorrectOption)}`}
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

              {submitted && question.explanation && (
                <div className="mt-2 p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 text-xs text-indigo-900 dark:text-indigo-200">
                  <strong className="text-indigo-600 dark:text-indigo-400 block mb-1">💡 Lời giải chi tiết:</strong>
                  <MathText text={question.explanation} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!preview && !result && (
        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving || (!timeUp && !allAnswered) || !studentName.trim()}
          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-bold transition"
        >
          {saving ? 'Đang nộp bài...' : `📤 Nộp bài (${answeredCount}/${questions.length} câu)`}
        </button>
      )}

      {message && (
        <p className={`text-xs font-medium ${message.startsWith('⚠️') ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
