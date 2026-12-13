import React, { useEffect, useState } from 'react';
import { ArrowLeft, FileText } from 'lucide-react';
import TestRunner from './TestRunner';

const GRADES = ['ALL', '6', '7', '8', '9', '10', '11', '12'];

const totalPoints = (exam) => {
  const points = exam.totalPoints ?? (exam.questions || []).reduce((sum, question) => sum + (Number(question.points) || 1), 0);
  return Number(Number(points).toFixed(2));
};

export default function TestCenter() {
  const [exams, setExams] = useState([]);
  const [selectedGrade, setSelectedGrade] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [activeExam, setActiveExam] = useState(null);

  useEffect(() => {
    const fetchExams = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/exams');
        const result = await res.json();
        if (result.success) setExams(result.data || []);
      } catch (err) {
        console.error('Lỗi khi tải bài kiểm tra:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchExams();
  }, []);

  const filteredExams = selectedGrade === 'ALL'
    ? exams
    : exams.filter((exam) => String(exam.grade) === selectedGrade);

  if (activeExam) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto p-4 md:p-6 bg-slate-50 dark:bg-slate-950/80 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveExam(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Danh sách bài kiểm tra
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{activeExam.title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Lớp {activeExam.grade} · {activeExam.questions?.length || 0} câu · {totalPoints(activeExam)} điểm
            {activeExam.durationMinutes > 0 && ` · ⏱️ ${activeExam.durationMinutes} phút`}
            {activeExam.createdAt && ` · ${new Date(activeExam.createdAt).toLocaleDateString('vi-VN')}`}
          </p>
          {activeExam.description && (
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">{activeExam.description}</p>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <TestRunner
            questions={activeExam.questions || []}
            examId={activeExam._id || activeExam.id}
            examTitle={activeExam.title}
            durationMinutes={activeExam.durationMinutes || 0}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto p-4 md:p-6 bg-slate-50 dark:bg-slate-950/80 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
      <div className="flex flex-wrap justify-between items-center gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <h2 className="text-xl font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
          📝 Bài Kiểm Tra
        </h2>
        <div className="flex items-center gap-2">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Lọc theo lớp:</label>
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium transition-colors cursor-pointer"
          >
            {GRADES.map((g) => (
              <option key={g} value={g}>{g === 'ALL' ? 'Tất cả các lớp' : `Khối ${g}`}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500 dark:text-slate-400 font-medium">⏳ Đang tải bài kiểm tra...</div>
      ) : filteredExams.length === 0 ? (
        <div className="text-center py-12 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800">
          Chưa có bài kiểm tra nào cho khối lớp này.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredExams.map((exam) => (
            <div key={exam._id || exam.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-sm hover:shadow-md transition">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 leading-snug">{exam.title}</h3>
                <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700/50 flex-shrink-0">
                  Lớp {exam.grade}
                </span>
              </div>
              {exam.description && (
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3">{exam.description}</p>
              )}
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> {exam.questions?.length || 0} câu · {totalPoints(exam)} điểm
                  {exam.durationMinutes > 0 && ` · ⏱️ ${exam.durationMinutes} phút`}
                </span>
                <span>{new Date(exam.createdAt).toLocaleDateString('vi-VN')}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveExam(exam)}
                className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold transition"
              >
                Làm bài
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
