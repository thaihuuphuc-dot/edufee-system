import React, { useEffect, useRef, useState } from 'react';
import { Pencil, Trash2, Plus, Save, X, ChevronDown } from 'lucide-react';
import TestRunner from './TestRunner';
import GeometryEditor from './GeometryEditor';
import Attachments from './Attachments';
import { FIGURE_TEMPLATES } from '../lib/figure-templates';
import { parseLatexExam } from '../lib/latex-import';
import examCodeGuide from '../lib/exam-code-guide.md?raw';

const newQuestion = () => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  type: 'multiple_choice',
  points: 1,
  question: '',
  options: ['', '', '', ''],
  correctOption: 0,
  correctAnswer: '',
  correctAnswers: [true, true, true, true],
  explanation: '',
  geogebraId: '',
  attachments: []
});

const newForm = () => ({
  title: '',
  grade: '10',
  description: '',
  durationMinutes: 0,
  questions: [newQuestion()]
});

export default function TestManager({ adminToken }) {
  const [exams, setExams] = useState([]);
  const [form, setForm] = useState(newForm);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [geometryTarget, setGeometryTarget] = useState(null);
  const [uploadingQuestion, setUploadingQuestion] = useState(null);
  const [latexOpen, setLatexOpen] = useState(false);
  const [latexText, setLatexText] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const [openQuestion, setOpenQuestion] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(true);
  const [openScores, setOpenScores] = useState(null);
  const formRef = useRef(null);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminToken}`
  };

  const fetchExams = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/exams', { headers: { Authorization: `Bearer ${adminToken}` } });
      const result = await res.json();
      if (result.success) setExams(result.data || []);
    } catch (err) {
      console.error('Lỗi khi tải bài kiểm tra:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubmissions = async () => {
    setLoadingSubmissions(true);
    try {
      const res = await fetch('/api/submissions', { headers: { Authorization: `Bearer ${adminToken}` } });
      const result = await res.json();
      if (result.success) setSubmissions(result.data || []);
    } catch (err) {
      console.error('Lỗi khi tải bảng điểm:', err);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  useEffect(() => {
    fetchExams();
    fetchSubmissions();
  }, []);

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const formatPoints = (value) => Number(Number(value || 0).toFixed(2));
  const examTotalPoints = (exam) => formatPoints(
    exam.totalPoints ?? (exam.questions || []).reduce((sum, question) => sum + (Number(question.points) || 1), 0)
  );
  const submissionsFor = (examId) => submissions.filter(
    (submission) => String(submission.examId?._id || submission.examId) === String(examId)
  );

  const updateQuestion = (index, updater) => {
    setForm((prev) => {
      const questions = [...prev.questions];
      questions[index] = updater(questions[index]);
      return { ...prev, questions };
    });
  };

  const handleAddQuestion = () => {
    const question = newQuestion();
    setOpenQuestion(question.id);
    setForm((prev) => ({ ...prev, questions: [...prev.questions, question] }));
  };

  const handleImportLatex = (replace = false) => {
    const { title, grade, description, durationMinutes, questions } = parseLatexExam(latexText);
    if (questions.length === 0) {
      setImportMessage('Không tìm thấy câu hỏi nào trong mã LaTeX. Kiểm tra lại các mốc "Câu 1." hoặc \\begin{ex}.');
      return;
    }

    setForm((prev) => ({
      ...prev,
      title: replace ? (title || prev.title) : (prev.title.trim() ? prev.title : title),
      grade: replace && grade ? grade : prev.grade,
      description: replace && description ? description : prev.description,
      durationMinutes: replace && durationMinutes !== null ? durationMinutes : prev.durationMinutes,
      questions: replace ? questions : [...prev.questions.filter((question) => question.question.trim()), ...questions]
    }));
    setLatexText('');
    setOpenQuestion(null);
    setImportMessage(`Đã ${replace ? 'thay thế bằng' : 'thêm'} ${questions.length} câu hỏi, gồm đáp án đúng và điểm đọc từ code. Nhớ kiểm tra lại trước khi lưu đề.`);
  };

  const handleCopyGuide = async () => {
    const fallbackCopy = () => {
      const area = document.createElement('textarea');
      area.value = examCodeGuide;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(area);
      return copied;
    };

    try {
      if (!navigator.clipboard) throw new Error('no clipboard');
      await navigator.clipboard.writeText(examCodeGuide);
      setImportMessage('Đã sao chép hướng dẫn AI. Dán vào cửa sổ AI rồi thêm yêu cầu đề của bạn.');
    } catch {
      if (fallbackCopy()) {
        setImportMessage('Đã sao chép hướng dẫn AI. Dán vào cửa sổ AI rồi thêm yêu cầu đề của bạn.');
      } else {
        setImportMessage('Không sao chép được. Mở tệp client/src/lib/exam-code-guide.md để lấy hướng dẫn.');
      }
    }
  };

  const handleRemoveQuestion = (index) => {
    setForm((prev) => ({ ...prev, questions: prev.questions.filter((_, i) => i !== index) }));
  };

  const handleQuestionField = (index, field, value) => {
    updateQuestion(index, (question) => ({ ...question, [field]: value }));
  };

  const handleTypeChange = (index, type) => {
    updateQuestion(index, (question) => ({
      ...question,
      type,
      correctAnswer: type === 'short_answer' ? question.correctAnswer : '',
      correctAnswers: question.correctAnswers?.length === 4 ? question.correctAnswers : [true, true, true, true],
      options: question.options?.length === 4 ? question.options : ['', '', '', '']
    }));
  };

  const handleOptionChange = (questionIndex, optionIndex, value) => {
    updateQuestion(questionIndex, (question) => {
      const options = [...(question.options || ['', '', '', ''])];
      options[optionIndex] = value;
      return { ...question, options };
    });
  };

  const handleTrueFalseChange = (questionIndex, statementIndex, value) => {
    updateQuestion(questionIndex, (question) => {
      const correctAnswers = [...(question.correctAnswers || [true, true, true, true])];
      correctAnswers[statementIndex] = value;
      return { ...question, correctAnswers };
    });
  };

  const insertFigure = (questionIndex, latex) => {
    const block = `${latex}\n`;
    updateQuestion(questionIndex, (question) => ({
      ...question,
      question: `${question.question}${question.question && !question.question.endsWith('\n') ? '\n' : ''}${block}`
    }));
  };

  const handleQuestionFileUpload = async (questionIndex, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    setUploadingQuestion(questionIndex);
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formData
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.message || 'Lỗi tải file lên.');

      updateQuestion(questionIndex, (question) => ({
        ...question,
        attachments: [
          ...(question.attachments || []),
          { url: result.fileUrl, name: result.fileName, type: result.fileType }
        ]
      }));
    } catch (err) {
      alert(err.message || 'Không thể upload file.');
    } finally {
      setUploadingQuestion(null);
      e.target.value = '';
    }
  };

  const handleRemoveQuestionAttachment = (questionIndex, attachmentIndex) => {
    updateQuestion(questionIndex, (question) => ({
      ...question,
      attachments: (question.attachments || []).filter((_, i) => i !== attachmentIndex)
    }));
  };

  const resetForm = () => {
    setForm(newForm());
    setEditingId(null);
    setOpenQuestion(null);
    setMessage({ type: '', text: '' });
  };

  const handleEdit = (exam) => {
    setEditingId(exam._id || exam.id);
    setForm({
      title: exam.title || '',
      grade: exam.grade || '10',
      description: exam.description || '',
      durationMinutes: Number(exam.durationMinutes) || 0,
      questions: (exam.questions || []).map((question, index) => ({
        id: question.id || `${Date.now()}-${index}`,
        type: question.type || 'multiple_choice',
        points: Number(question.points) || 1,
        question: question.question || '',
        options: question.options?.length === 4 ? [...question.options] : ['', '', '', ''],
        correctOption: Number(question.correctOption) || 0,
        correctAnswer: question.correctAnswer || '',
        correctAnswers: question.correctAnswers?.length === 4 ? question.correctAnswers.map(Boolean) : [true, true, true, true],
        explanation: question.explanation || '',
        geogebraId: question.geogebraId || '',
        attachments: Array.isArray(question.attachments) ? question.attachments : []
      }))
    });
    setOpenQuestion(null);
    setMessage({ type: '', text: '' });
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDelete = async (exam) => {
    const examId = exam._id || exam.id;
    if (!window.confirm(`Xóa bài kiểm tra "${exam.title}" và toàn bộ bài nộp liên quan?`)) return;

    try {
      const res = await fetch(`/api/exams/${examId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.message || 'Xóa thất bại.');
      setExams((prev) => prev.filter((item) => (item._id || item.id) !== examId));
      setSubmissions((prev) => prev.filter((submission) => String(submission.examId?._id || submission.examId) !== String(examId)));
      if (editingId === examId) resetForm();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng nhập tên bài kiểm tra.' });
      return;
    }
    if (form.questions.length === 0) {
      setMessage({ type: 'error', text: 'Cần ít nhất 1 câu hỏi.' });
      return;
    }

    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(editingId ? `/api/exams/${editingId}` : '/api/exams', {
        method: editingId ? 'PUT' : 'POST',
        headers: authHeaders,
        body: JSON.stringify(form)
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.message || 'Lưu bài kiểm tra thất bại.');

      setMessage({ type: 'success', text: result.message || 'Đã lưu bài kiểm tra!' });
      setForm(newForm());
      setEditingId(null);
      fetchExams();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-6 bg-slate-50 dark:bg-slate-950/80 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">📝 Ngân Hàng Bài Kiểm Tra</h2>
        <button
          type="button"
          onClick={resetForm}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
        >
          + Tạo bài kiểm tra mới
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form ref={formRef} onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
          <h3 className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
            {editingId ? 'Sửa bài kiểm tra' : 'Tạo bài kiểm tra mới'}
          </h3>

          {message.text && (
            <div className={`p-3 rounded-xl text-xs font-semibold ${message.type === 'success' ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' : 'bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'}`}>
              {message.text}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Tên bài kiểm tra</label>
            <input
              type="text"
              placeholder="Ví dụ: Kiểm tra 15 phút - Hàm số bậc hai"
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-400 dark:placeholder-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Khối lớp</label>
              <select
                value={form.grade}
                onChange={(e) => setField('grade', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="6">Khối 6</option>
                <option value="7">Khối 7</option>
                <option value="8">Khối 8</option>
                <option value="9">Khối 9</option>
                <option value="10">Khối 10</option>
                <option value="11">Khối 11</option>
                <option value="12">Khối 12</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Thời gian (phút)</label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="0 = không giới hạn"
                value={form.durationMinutes}
                onChange={(e) => setField('durationMinutes', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-400 dark:placeholder-slate-500"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Mô tả (tùy chọn)</label>
              <input
                type="text"
                placeholder="Thời gian, phạm vi kiến thức..."
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-400 dark:placeholder-slate-500"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => { setLatexOpen((open) => !open); setImportMessage(''); }}
              className="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-bold transition"
            >
              📥 Nhập đề từ code (LaTeX)
            </button>

            {latexOpen && (
              <div className="mt-2 space-y-2">
                <textarea
                  rows={8}
                  value={latexText}
                  onChange={(e) => { setLatexText(e.target.value); setImportMessage(''); }}
                  placeholder={'Dán mã đề vào đây, ví dụ:\nCâu 1. Cho hàm số $y=x^2$. Tập xác định là\nA. $\\mathbb{R}$ B. $(0;+\\infty)$ C. $[0;+\\infty)$ D. $\\varnothing$\n\\dapan{B}\n\\diem{1}'}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-[11px]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleImportLatex(false)}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition"
                  >
                    ➕ Thêm vào đề hiện tại
                  </button>
                  <button
                    type="button"
                    onClick={() => handleImportLatex(true)}
                    className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-white rounded-lg text-xs font-bold transition"
                  >
                    ♻️ Thay thế toàn bộ đề
                  </button>
                  <button
                    type="button"
                    onClick={() => setLatexOpen(false)}
                    className="text-slate-500 dark:text-slate-400 hover:text-slate-700 text-xs font-semibold"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyGuide}
                    className="sm:ml-auto px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition"
                  >
                    📋 Sao chép hướng dẫn cho AI
                  </button>
                </div>
                {importMessage && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">{importMessage}</p>
                )}
                <details className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5">
                  <summary className="cursor-pointer text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    📘 Cú pháp đáp án đúng và điểm (bấm để xem)
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-slate-600 dark:text-slate-300">{String.raw`Trắc nghiệm:  \dapan{B}
Đúng/Sai:     \dapan{Đ,S,Đ,S}
Điền đáp số:  \shortans{4}
Điểm câu hỏi: \diem{2.5}
Khối, giờ:    \khoi{8}  \thoigian{45}`}</pre>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Đáp án, điểm và thông tin đề nằm ngay trong code khi dán vào, không phải bấm chọn lại.
                  </p>
                </details>
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                ❓ Câu hỏi ({form.questions.length} câu · {formatPoints(form.questions.reduce((sum, question) => sum + (Number(question.points) || 1), 0))} điểm)
              </label>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Thêm câu hỏi
              </button>
            </div>

            {form.questions.map((question, qIdx) => {
              const key = question.id || qIdx;
              const isOpen = openQuestion === key;
              return (
              <div key={key} className="bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                <div className="flex items-center gap-2 p-2.5">
                  <button
                    type="button"
                    onClick={() => setOpenQuestion(isOpen ? null : key)}
                    className="flex flex-1 items-center gap-2 min-w-0 text-left cursor-pointer"
                  >
                    <span className="font-bold text-indigo-500 whitespace-nowrap">Câu #{qIdx + 1}</span>
                    <span className="hidden sm:inline text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                      {question.type === 'true_false' ? 'Đúng/Sai' : question.type === 'short_answer' ? 'Điền đáp số' : 'Trắc nghiệm'}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {formatPoints(question.points || 1)}đ
                    </span>
                    <span className="truncate text-slate-500 dark:text-slate-400">
                      {(question.question || '').replace(/\s+/g, ' ').slice(0, 70) || 'Chưa có nội dung'}
                    </span>
                    <ChevronDown className={`w-4 h-4 ml-auto shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(qIdx)}
                    className="text-rose-500 hover:text-rose-700 font-semibold px-1 shrink-0"
                  >
                    Xóa
                  </button>
                </div>

                {isOpen && (
                <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-700 p-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={question.type}
                      onChange={(e) => handleTypeChange(qIdx, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="multiple_choice">Trắc nghiệm</option>
                      <option value="true_false">Đúng / Sai</option>
                      <option value="short_answer">Điền đáp số</option>
                    </select>
                    <label className="flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-400">
                      Điểm
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={question.points ?? 1}
                        onChange={(e) => handleQuestionField(qIdx, 'points', e.target.value)}
                        className="w-16 px-1.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setGeometryTarget(qIdx)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold"
                    >
                      📐 Vẽ hình
                    </button>
                    <select
                      value=""
                      onChange={(e) => {
                        const tpl = FIGURE_TEMPLATES.find((t) => t.id === e.target.value);
                        if (tpl) insertFigure(qIdx, tpl.code);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-semibold cursor-pointer"
                    >
                      <option value="">+ Chèn mẫu hình</option>
                      {FIGURE_TEMPLATES.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    placeholder={'Nội dung câu hỏi... Dùng $f(x)=x^2$. Dán thẳng \\begin{tikzpicture}...\\end{tikzpicture} (hoặc ```latex ... ```) để tự vẽ hình.'}
                    value={question.question}
                    onChange={(e) => handleQuestionField(qIdx, 'question', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono font-medium"
                  />
                </div>

                {question.type === 'multiple_choice' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {['A', 'B', 'C', 'D'].map((label, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-1.5">
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={Number(question.correctOption) === oIdx}
                          onChange={() => handleQuestionField(qIdx, 'correctOption', oIdx)}
                          className="text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="font-bold text-slate-700 dark:text-slate-300 w-4">{label}.</span>
                        <input
                          type="text"
                          placeholder={`Lựa chọn ${label}`}
                          value={question.options[oIdx] || ''}
                          onChange={(e) => handleOptionChange(qIdx, oIdx, e.target.value)}
                          className="flex-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs font-medium"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {question.type === 'short_answer' && (
                  <div className="pt-1">
                    <input
                      type="text"
                      placeholder="Đáp số đúng (vd: 2.5 hoặc x=3)..."
                      value={question.correctAnswer || ''}
                      onChange={(e) => handleQuestionField(qIdx, 'correctAnswer', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-bold"
                    />
                  </div>
                )}

                {question.type === 'true_false' && (
                  <div className="space-y-2 pt-1">
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Nhập 4 ý a), b), c), d) và chọn Đúng/Sai cho từng ý:
                    </span>
                    {['a', 'b', 'c', 'd'].map((label, sIdx) => (
                      <div key={label} className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                        <span className="font-bold text-slate-700 dark:text-slate-300 w-4">{label})</span>
                        <input
                          type="text"
                          placeholder={`Nội dung ý ${label}) (hỗ trợ KaTeX)...`}
                          value={question.options?.[sIdx] || ''}
                          onChange={(e) => handleOptionChange(qIdx, sIdx, e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs font-medium"
                        />
                        <div className="flex gap-3 pl-5 sm:pl-1 flex-shrink-0">
                          {[{ value: true, label: 'Đúng' }, { value: false, label: 'Sai' }].map((option) => (
                            <label key={String(option.value)} className="flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                              <input
                                type="radio"
                                name={`tf-${qIdx}-${sIdx}`}
                                checked={(question.correctAnswers?.[sIdx] ?? true) === option.value}
                                onChange={() => handleTrueFalseChange(qIdx, sIdx, option.value)}
                                className="text-emerald-600 focus:ring-emerald-500"
                              />
                              {option.label}
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="GeoGebra Material ID hoặc link (tùy chọn)..."
                    value={question.geogebraId || ''}
                    onChange={(e) => handleQuestionField(qIdx, 'geogebraId', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                  <div className="space-y-1">
                    <input
                      type="file"
                      accept="image/*,video/*,application/pdf"
                      onChange={(e) => handleQuestionFileUpload(qIdx, e)}
                      disabled={uploadingQuestion === qIdx}
                      className="text-[11px] text-slate-500 dark:text-slate-400 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer"
                    />
                    {uploadingQuestion === qIdx && (
                      <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium block">⏳ Đang tải file lên...</span>
                    )}
                  </div>
                </div>

                {question.attachments?.length > 0 && (
                  <div className="space-y-1">
                    {question.attachments.map((file, aIdx) => (
                      <div key={aIdx} className="flex justify-between items-center bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                        <span className="truncate max-w-[250px] text-indigo-700 dark:text-indigo-300 font-medium">📎 {file.name}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveQuestionAttachment(qIdx, aIdx)}
                          className="text-rose-600 dark:text-rose-400 hover:text-rose-800 font-bold ml-2 px-1"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <Attachments attachments={question.attachments} />
                  </div>
                )}

                <input
                  type="text"
                  placeholder="Lời giải chi tiết (tùy chọn)..."
                  value={question.explanation || ''}
                  onChange={(e) => handleQuestionField(qIdx, 'explanation', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                />
                </div>
                )}
              </div>
              );
            })}
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition shadow-sm disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Đang lưu...' : editingId ? 'Cập nhật bài kiểm tra' : 'Lưu bài kiểm tra'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition flex items-center gap-1.5"
              >
                <X className="w-4 h-4" /> Hủy
              </button>
            )}
          </div>
        </form>

        <GeometryEditor
          open={geometryTarget !== null}
          onClose={() => setGeometryTarget(null)}
          onInsert={(latex) => {
            if (geometryTarget === null) return;
            insertFigure(geometryTarget, latex);
          }}
        />

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3 flex flex-col shadow-sm lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)]">
          <h3 className="text-lg font-bold text-emerald-600 dark:text-emerald-400 border-b border-slate-100 dark:border-slate-800 pb-2 flex flex-wrap items-center justify-between gap-2">
            <span>👁️ Xem trước đề</span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {form.questions.length} câu · {formatPoints(form.questions.reduce((sum, question) => sum + (Number(question.points) || 1), 0))} điểm
            </span>
          </h3>
          <div className="flex-1 min-h-0 bg-slate-50 dark:bg-slate-950/60 rounded-xl p-4 border border-slate-200 dark:border-slate-800 overflow-y-auto max-h-[650px] lg:max-h-none">
            {form.questions.length === 0 ? (
              <p className="text-sm text-slate-400 italic">Thêm câu hỏi để xem trước đề.</p>
            ) : (
              <TestRunner questions={form.questions} preview />
            )}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">📚 Kho bài kiểm tra ({exams.length})</h3>
        {loading ? (
          <div className="text-xs text-slate-400 italic">Đang tải...</div>
        ) : exams.length === 0 ? (
          <div className="text-xs text-slate-400 italic">Chưa có bài kiểm tra nào.</div>
        ) : (
          <div className="space-y-3">
            {exams.map((exam) => {
              const examId = exam._id || exam.id;
              const totalPoints = examTotalPoints(exam);
              const rows = submissionsFor(examId);
              const average = rows.length
                ? formatPoints(rows.reduce((sum, row) => sum + Number(row.score || 0), 0) / rows.length)
                : 0;
              return (
                <div key={examId} className="bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 text-sm">
                  <div className="p-3.5 flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <span className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-semibold mr-2 border border-blue-200 dark:border-blue-800">
                        Lớp {exam.grade}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">{exam.title}</span>
                      <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium ml-2">
                        ({exam.questions?.length || 0} câu · {totalPoints} điểm)
                      </span>
                      {exam.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{exam.description}</p>
                      )}
                      {rows.length > 0 && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1">
                          📊 {rows.length} bài nộp · Trung bình {average}/{totalPoints} điểm
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setOpenScores(openScores === examId ? null : examId)}
                        className="px-3 py-1 bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 hover:bg-indigo-200 dark:hover:bg-indigo-900/60 rounded-lg text-xs font-semibold transition border border-indigo-200 dark:border-indigo-800/60"
                      >
                        📊 Bảng điểm ({rows.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEdit(exam)}
                        className="px-3 py-1 bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-200 dark:hover:bg-amber-900/60 rounded-lg text-xs font-semibold transition border border-amber-200 dark:border-amber-800/60 flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" /> Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(exam)}
                        className="px-3 py-1 bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-200 dark:hover:bg-rose-900/60 rounded-lg text-xs font-semibold transition border border-rose-200 dark:border-rose-800/60 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Xóa
                      </button>
                    </div>
                  </div>

                  {openScores === examId && (
                    <div className="border-t border-slate-200 dark:border-slate-700/60 p-3.5 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Bảng điểm bài nộp</span>
                        <button
                          type="button"
                          onClick={fetchSubmissions}
                          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          🔄 Tải lại
                        </button>
                      </div>
                      {loadingSubmissions ? (
                        <div className="text-xs text-slate-400 italic">Đang tải...</div>
                      ) : rows.length === 0 ? (
                        <div className="text-xs text-slate-400 italic">Chưa có học sinh nào nộp bài kiểm tra này.</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                              <tr>
                                <th className="py-1.5 pr-3">Học sinh</th>
                                <th className="py-1.5 pr-3">Điểm</th>
                                <th className="py-1.5 pr-3">Câu đúng</th>
                                <th className="py-1.5">Nộp lúc</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
                              {rows.map((row) => {
                                const rowTotal = Number(row.totalPoints) || row.totalQuestions || 0;
                                const correctCount = (row.answers || []).filter((answer) => answer.isCorrect).length;
                                return (
                                  <tr key={row._id} className="text-slate-700 dark:text-slate-300">
                                    <td className="py-1.5 pr-3 font-bold text-slate-900 dark:text-slate-100">{row.studentName}</td>
                                    <td className="py-1.5 pr-3 font-bold text-indigo-600 dark:text-indigo-400">
                                      {formatPoints(row.score)}/{formatPoints(rowTotal)}
                                    </td>
                                    <td className="py-1.5 pr-3">{correctCount}/{row.totalQuestions}</td>
                                    <td className="py-1.5 text-slate-500 dark:text-slate-400">
                                      {new Date(row.submittedAt).toLocaleString('vi-VN')}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
