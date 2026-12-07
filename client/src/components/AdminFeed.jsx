import React, { useState, useEffect, useRef } from 'react';
import MathText from './MathText';
import GeoGebraEmbed from './GeoGebraEmbed';
import QuizInteractive from './QuizInteractive';
import GeometryEditor from './GeometryEditor';

// Mẫu hình: TikZ core/pgfplots luôn chạy; tkz-euclide, fillbetween, tiếng Việt cần TeX Live/MiKTeX trên server.
const FIGURE_TEMPLATES = [
  {
    id: 'table',
    label: 'Bảng số liệu',
    code: String.raw`\begin{tikzpicture}
\node[draw, inner sep=6pt] {\begin{tabular}{|c|c|c|}\hline
$x$ & 0 & 1 \\\hline
$y$ & 2 & 3 \\\hline
\end{tabular}};
\end{tikzpicture}`
  },
  {
    id: 'graph',
    label: 'Đồ thị hàm số',
    code: String.raw`\usepackage{pgfplots}
\pgfplotsset{compat=1.16}
\begin{tikzpicture}
\begin{axis}[axis lines=middle, xlabel={$x$}, ylabel={$y$},
  domain=-3:3, samples=120, width=8cm, height=6cm, grid=both,
  grid style={gray!20}, legend pos=north west]
\addplot[blue, thick] {x^2-2*x-1};
\addlegendentry{$y=x^2-2x-1$}
\end{axis}
\end{tikzpicture}`
  },
  {
    id: 'bar',
    label: 'Biểu đồ cột',
    code: String.raw`\usepackage{pgfplots}
\pgfplotsset{compat=1.16}
\begin{tikzpicture}
\begin{axis}[ybar, bar width=16pt, ymin=0,
  xlabel={$t$}, ylabel={$y$}, nodes near coords,
  symbolic x coords={2023,2024,2025}, xtick=data]
\addplot coordinates {(2023,7) (2024,8) (2025,9)};
\end{axis}
\end{tikzpicture}`
  },
  {
    id: 'plane',
    label: 'Hình học phẳng (góc, trung tuyến)',
    code: String.raw`\usetikzlibrary{angles,quotes,calc}
\begin{tikzpicture}[scale=1.2]
\coordinate (A) at (0,0);
\coordinate (B) at (4,0);
\coordinate (C) at (1.5,3);
\draw[thick] (A)--(B)--(C)--cycle;
\pic[draw,"$\alpha$",angle radius=8mm] {angle=C--A--B};
\pic[draw,"$\beta$",angle radius=7mm] {angle=A--B--C};
\pic[draw,"$\gamma$",angle radius=9mm] {angle=B--C--A};
\coordinate (M) at ($(A)!0.5!(B)$);
\draw[thick, red] (C)--(M) node[midway, above right] {$m$};
\node[below left] at (A) {$A$};
\node[below right] at (B) {$B$};
\node[above] at (C) {$C$};
\node[below] at (M) {$M$};
\end{tikzpicture}`
  },
  {
    id: 'space',
    label: 'Hình học không gian (tứ diện)',
    code: String.raw`\usepackage{tikz-3dplot}
\tdplotsetmaincoords{70}{110}
\begin{tikzpicture}[tdplot_main_coords, scale=1.2]
\coordinate (A) at (0,0,0);
\coordinate (B) at (3,0,0);
\coordinate (C) at (0,3,0);
\coordinate (D) at (0,0,3);
\draw[thick] (A)--(B)--(C)--cycle;
\draw[thick] (A)--(D) (B)--(D) (C)--(D);
\draw[dashed] (A)--(C);
\node[below] at (A) {$A$};
\node[below] at (B) {$B$};
\node[right] at (C) {$C$};
\node[above] at (D) {$D$};
\end{tikzpicture}`
  },
  {
    id: 'circle',
    label: 'Đường tròn',
    code: String.raw`\begin{tikzpicture}[scale=1.2]
\coordinate (O) at (0,0);
\draw[thick] (O) circle (2);
\draw[thick] (O)--(2,0) node[midway, below] {$R$};
\fill (O) circle (1.5pt) node[below left] {$O$};
\end{tikzpicture}`
  },
  {
    id: 'tkz',
    label: 'Hình học nâng cao (tkz-euclide)',
    code: String.raw`\usepackage{tkz-euclide}
\begin{tikzpicture}[scale=1.2]
\tkzDefPoint(0,0){A}
\tkzDefPoint(4,0){B}
\tkzDefPoint(1.5,3){C}
\tkzDrawPolygon(A,B,C)
\tkzDefMidPoint(A,B)\tkzGetPoint{M}
\tkzDrawSegment(C,M)
\tkzLabelPoints[below](A,B)
\tkzLabelPoints[above](C)
\tkzLabelPoints[below](M)
\tkzMarkAngle[size=0.7](B,A,C)
\tkzMarkAngle[size=0.6](A,B,C)
\node at (1.7,1.6) {Tam giác ABC};
\end{tikzpicture}`
  },
  {
    id: 'fillbetween',
    label: 'Diện tích giữa hai đồ thị',
    code: String.raw`\usepackage{pgfplots}
\usepgfplotslibrary{fillbetween}
\pgfplotsset{compat=1.18}
\begin{tikzpicture}
\begin{axis}[axis lines=middle, xlabel={$x$}, ylabel={$y$},
  domain=-2:2, samples=120, width=8cm, height=6cm]
\addplot[name path=A, blue, thick] {x^2};
\addplot[name path=B, red, thick] {2};
\addplot[blue!20] fill between[of=A and B];
\end{axis}
\end{tikzpicture}`
  }
];

const AdminFeed = ({ adminToken }) => {
  const [activeTab, setActiveTab] = useState('feed'); // 'feed' | 'submissions'
  
  // State bài viết
  const [posts, setPosts] = useState([]);
  const [title, setTitle] = useState('');
  const [grade, setGrade] = useState('10');
  const [content, setContent] = useState('');
  const [showGeometry, setShowGeometry] = useState(false);
  const [attachments, setAttachments] = useState([]); // [{ url, name, type }]
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const contentRef = useRef(null);

  const insertFigure = (latex) => {
    const block = '```latex\n' + latex + '\n```\n';
    const el = contentRef.current;
    const start = el ? el.selectionStart : content.length;
    const end = el ? el.selectionEnd : content.length;
    setContent(content.slice(0, start) + block + content.slice(end));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.selectionStart = el.selectionEnd = start + block.length;
    });
  };

  // State GeoGebra & Quizzes
  const [geogebraId, setGeogebraId] = useState('');
  const [quizzes, setQuizzes] = useState([]);

  // State Submissions (Bài làm của học sinh)
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  const API_BASE = '/api';

  const fetchPosts = async () => {
    try {
      const res = await fetch(`${API_BASE}/posts`);
      const result = await res.json();
      if (result.success) setPosts(result.data);
    } catch (err) {
      console.error('Lỗi khi tải danh sách bài viết:', err);
    }
  };

  const fetchSubmissions = async () => {
    setLoadingSubmissions(true);
    try {
      const res = await fetch(`${API_BASE}/submissions`);
      const result = await res.json();
      if (result.success) {
        setSubmissions(result.data || []);
      }
    } catch (err) {
      console.error('Lỗi khi tải danh sách nộp bài:', err);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  useEffect(() => {
    if (activeTab === 'submissions') {
      fetchSubmissions();
    }
  }, [activeTab]);

  // Thao tác Quizzes
  const handleAddQuiz = () => {
    setQuizzes(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        type: 'multiple_choice',
        question: '',
        options: ['', '', '', ''],
        correctOption: 0,
        correctAnswer: '',
        correctAnswers: [true, true, true, true],
        explanation: ''
      }
    ]);
  };

  const handleRemoveQuiz = (index) => {
    setQuizzes(prev => prev.filter((_, i) => i !== index));
  };

  const handleQuizChange = (index, field, value) => {
    setQuizzes(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleOptionChange = (quizIdx, optIdx, value) => {
    setQuizzes(prev => {
      const updated = [...prev];
      const updatedOptions = [...updated[quizIdx].options];
      updatedOptions[optIdx] = value;
      updated[quizIdx] = { ...updated[quizIdx], options: updatedOptions };
      return updated;
    });
  };

  const handleQuizTypeChange = (index, type) => {
    setQuizzes(prev => prev.map((quiz, i) => {
      if (i !== index) return quiz;
      return {
        ...quiz,
        type,
        correctAnswer: type === 'short_answer' ? quiz.correctAnswer : '',
        correctAnswers: quiz.correctAnswers?.length === 4 ? quiz.correctAnswers : [true, true, true, true],
        options: quiz.options?.length === 4 ? quiz.options : ['', '', '', '']
      };
    }));
  };

  const handleTrueFalseChange = (quizIdx, statementIdx, value) => {
    setQuizzes(prev => {
      const updated = [...prev];
      const answers = [...(updated[quizIdx].correctAnswers || [true, true, true, true])];
      answers[statementIdx] = value;
      updated[quizIdx] = { ...updated[quizIdx], correctAnswers: answers };
      return updated;
    });
  };

  // Upload File
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    try {
      const res = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${adminToken}`
        },
        body: formData
      });

      const result = await res.json();
      if (result.success) {
        setAttachments(prev => [
          ...prev,
          { url: result.fileUrl, name: result.fileName, type: result.fileType }
        ]);
      } else {
        alert(result.message || 'Lỗi tải file lên.');
      }
    } catch (err) {
      alert('Không thể kết nối máy chủ để upload file.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = (index) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  // Đăng bài mới
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng điền đầy đủ tiêu đề và nội dung.' });
      return;
    }

    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await fetch(`${API_BASE}/posts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ 
          title, 
          grade, 
          content, 
          attachments,
          geogebraId: geogebraId.trim(),
          quizzes 
        })
      });

      const result = await res.json();

      if (res.ok && result.success) {
        setMessage({ type: 'success', text: '🎉 Đăng bài viết mới thành công!' });
        setTitle('');
        setContent('');
        setAttachments([]);
        setGeogebraId('');
        setQuizzes([]);
        fetchPosts();
      } else {
        setMessage({ type: 'error', text: result.message || result.error || 'Phiên đăng nhập hết hạn hoặc không đủ quyền.' });
      }
    } catch (err) {
      console.error('Lỗi Submit Post:', err);
      setMessage({ type: 'error', text: 'Không thể kết nối đến Backend. Hãy kiểm tra server.js!' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bài viết này không? (Tất cả kết quả làm bài của bài này cũng sẽ bị dọn dẹp)')) return;

    try {
      const res = await fetch(`${API_BASE}/posts/${postId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const result = await res.json();
      if (result.success) {
        setPosts(prev => prev.filter(p => (p._id || p.id) !== postId));
      }
    } catch (err) {
      alert('Lỗi máy chủ khi xóa bài.');
    }
  };

  const handleDeleteComment = async (commentId, postId) => {
    if (!window.confirm("Bạn có chắc chắn muốn xóa bình luận này không?")) return;

    try {
      const res = await fetch(`${API_BASE}/comments/${commentId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        }
      });

      if (res.ok) {
        setPosts(prevPosts =>
          prevPosts.map(post => {
            const currentPostId = post._id || post.id;
            if (currentPostId === postId) {
              return {
                ...post,
                comments: (post.comments || []).filter(c => (c._id || c.id) !== commentId)
              };
            }
            return post;
          })
        );
      } else {
        const data = await res.json();
        alert(data.message || "Xóa bình luận thất bại.");
      }
    } catch (err) {
      console.error("Lỗi xóa bình luận:", err);
      alert("Đã xảy ra lỗi kết nối máy chủ.");
    }
  };

  return (
    <div className="admin-feed-container space-y-6 max-w-7xl mx-auto p-4 md:p-6 bg-slate-50 dark:bg-slate-950/80 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm transition-colors duration-200">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-200 dark:border-slate-800 pb-3 gap-3">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          ✍️ Quản Lý Bài Giảng & Quiz Interactive
        </h2>
        
        {/* Navigation Tabs */}
        <div className="flex space-x-2 bg-slate-200 dark:bg-slate-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'feed'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            📝 Bài Đăng & Soạn Bài
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'submissions'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            📊 Kết Quả Nộp Bài
            {submissions.length > 0 && (
              <span className="px-2 py-0.5 text-[10px] bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded-full font-extrabold">
                {submissions.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: BÀI ĐĂNG & SOẠN THẢO */}
      {activeTab === 'feed' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Form soạn bài */}
            <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
              <h3 className="text-lg font-bold text-blue-600 dark:text-blue-400">Soạn Bài Giảng Mới</h3>

              {message.text && (
                <div className={`p-3 rounded-xl text-xs font-semibold ${message.type === 'success' ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' : 'bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'}`}>
                  {message.text}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Tiêu đề bài viết</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Bài tập Đạo hàm & File đề thi..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Khối Lớp</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="6">Khối 6</option>
                  <option value="7">Khối 7</option>
                  <option value="10">Khối 10</option>
                  <option value="11">Khối 11</option>
                  <option value="12">Khối 12</option>
                </select>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold">Nội dung (KaTeX + Hình vẽ LaTeX/TikZ)</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowGeometry(true)}
                      className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold cursor-pointer"
                    >
                      📐 Vẽ hình
                    </button>
                    <select
                    value=""
                    onChange={(e) => {
                      const tpl = FIGURE_TEMPLATES.find((t) => t.id === e.target.value);
                      if (tpl) insertFigure(tpl.code);
                    }}
                    className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold cursor-pointer"
                  >
                    <option value="">+ Chèn mẫu hình</option>
                    {FIGURE_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                  </div>
                </div>
                <textarea
                  ref={contentRef}
                  rows={6}
                  placeholder={'Nhập nội dung... Dùng $f(x) = x^2$ hoặc $$ \\int_0^1 x dx $$\nVẽ hình: bọc mã LaTeX/TikZ trong khối ```latex ... ```'}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400 dark:placeholder-slate-500"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Vẽ hình bằng LaTeX/TikZ: <code className="px-1 rounded bg-slate-200 dark:bg-slate-700">{'```latex ... ```'}</code>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Hỗ trợ: pgfplots (đồ thị/axis/addplot, biểu đồ cột), tikz-3dplot (hình không gian), node, bảng tabular/matrix; thư viện TikZ: calc, angles, quotes, intersections, patterns, positioning, shapes, decorations.
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Server có TeX Live/MiKTeX (latex + dvisvgm): hỗ trợ thêm tkz-euclide, fillbetween và chữ Việt có dấu. Nếu thiếu, các mục này sẽ báo lỗi.
                </p>
              </div>

              <GeometryEditor
                open={showGeometry}
                onClose={() => setShowGeometry(false)}
                onInsert={insertFigure}
              />

              {/* GeoGebra Material ID */}
              <div className="space-y-1 border-t border-slate-100 dark:border-slate-800 pt-3">
                <label className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  📐 GeoGebra Material ID / Link (Tùy chọn)
                </label>
                <input
                  type="text"
                  placeholder="VD: m7v2wz8x hoặc https://www.geogebra.org/m/m7v2wz8x"
                  value={geogebraId}
                  onChange={(e) => setGeogebraId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* File đính kèm */}
              <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold block">📁 Đính kèm File (PDF, Ảnh, Video)</label>
                <input
                  type="file"
                  accept="image/*,video/*,application/pdf"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
                />
                {uploading && <span className="text-xs text-amber-600 dark:text-amber-400 font-medium block">⏳ Đang tải file lên máy chủ...</span>}

                {attachments.length > 0 && (
                  <div className="space-y-1 mt-2">
                    {attachments.map((file, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs bg-slate-100 dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                        <span className="truncate max-w-[250px] text-blue-700 dark:text-blue-300 font-medium">📎 {file.name}</span>
                        <button type="button" onClick={() => handleRemoveAttachment(idx)} className="text-rose-600 dark:text-rose-400 hover:text-rose-800 font-bold ml-2 px-1">
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Kho Quiz Interactive */}
              <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    ❓ Kho Câu Hỏi Luyện Tập ({quizzes.length} câu)
                  </label>
                  <button
                    type="button"
                    onClick={handleAddQuiz}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition"
                  >
                    + Thêm câu hỏi
                  </button>
                </div>

                {quizzes.map((quiz, qIdx) => (
                  <div key={quiz.id || qIdx} className="p-3 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-indigo-500">Câu #{qIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveQuiz(qIdx)}
                        className="text-rose-500 hover:text-rose-700 font-semibold"
                      >
                        Xóa câu này
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Nội dung câu hỏi (hỗ trợ KaTeX $f(x)=x^2$)..."
                        value={quiz.question}
                        onChange={(e) => handleQuizChange(qIdx, 'question', e.target.value)}
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium"
                      />
                      <select
                        value={quiz.type}
                        onChange={(e) => handleQuizTypeChange(qIdx, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer"
                      >
                        <option value="multiple_choice">Trắc nghiệm</option>
                        <option value="true_false">Đúng / Sai</option>
                        <option value="short_answer">Điền đáp số</option>
                      </select>
                    </div>

                    {quiz.type === 'multiple_choice' && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {['A', 'B', 'C', 'D'].map((lbl, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-1.5">
                              <input
                                type="radio"
                                name={`correct-${qIdx}`}
                                checked={Number(quiz.correctOption) === oIdx}
                                onChange={() => handleQuizChange(qIdx, 'correctOption', oIdx)}
                                className="text-indigo-600 focus:ring-indigo-500"
                              />
                              <span className="font-bold text-slate-700 dark:text-slate-300 w-4">{lbl}.</span>
                              <input
                                type="text"
                                placeholder={`Lựa chọn ${lbl}`}
                                value={quiz.options[oIdx] || ''}
                                onChange={(e) => handleOptionChange(qIdx, oIdx, e.target.value)}
                                className="flex-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs font-medium"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {quiz.type === 'short_answer' && (
                      <div className="pt-1">
                        <input
                          type="text"
                          placeholder="Đáp số đúng (vd: 2.5 hoặc x=3)..."
                          value={quiz.correctAnswer || ''}
                          onChange={(e) => handleQuizChange(qIdx, 'correctAnswer', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-bold"
                        />
                      </div>
                    )}

                    {quiz.type === 'true_false' && (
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
                              value={quiz.options?.[sIdx] || ''}
                              onChange={(e) => handleOptionChange(qIdx, sIdx, e.target.value)}
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs font-medium"
                            />
                            <div className="flex gap-3 pl-5 sm:pl-1 flex-shrink-0">
                              {[{ value: true, label: 'Đúng' }, { value: false, label: 'Sai' }].map((opt) => (
                                <label key={String(opt.value)} className="flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                                  <input
                                    type="radio"
                                    name={`tf-${qIdx}-${sIdx}`}
                                    checked={(quiz.correctAnswers?.[sIdx] ?? true) === opt.value}
                                    onChange={() => handleTrueFalseChange(qIdx, sIdx, opt.value)}
                                    className="text-emerald-600 focus:ring-emerald-500"
                                  />
                                  {opt.label}
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="pt-1">
                      <input
                        type="text"
                        placeholder="Lời giải chi tiết (tùy chọn)..."
                        value={quiz.explanation || ''}
                        onChange={(e) => handleQuizChange(qIdx, 'explanation', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang xuất bản...' : '🚀 Xuất Bản Bài Viết'}
              </button>
            </form>

            {/* Live Preview */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3 flex flex-col shadow-sm">
              <h3 className="text-lg font-bold text-emerald-600 dark:text-emerald-400 border-b border-slate-100 dark:border-slate-800 pb-2">
                👁️ Live KaTeX, Hình LaTeX/TikZ, GeoGebra & Quiz Preview
              </h3>
              <div className="flex-1 bg-slate-50 dark:bg-slate-950/60 rounded-xl p-4 border border-slate-200 dark:border-slate-800 overflow-y-auto max-h-[650px] space-y-3">
                <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title || 'Chưa có tiêu đề'}</h4>
                <div className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed">
                  <MathText text={content || 'Chưa có nội dung...'} />
                </div>

                {geogebraId && <GeoGebraEmbed materialId={geogebraId} />}

                {attachments.length > 0 && (
                  <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-xs text-amber-600 dark:text-amber-400 font-bold block">📁 Xem trước phương tiện đính kèm:</span>
                    {attachments.map((att, i) => (
                      <div key={i} className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                        {att.type.startsWith('image/') && (
                          <div className="space-y-1">
                            <img src={att.url} alt="" className="w-full max-h-[350px] object-contain rounded-lg bg-slate-100 dark:bg-black/50 border border-slate-200 dark:border-slate-800" />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate font-medium">🖼️ {att.name}</span>
                          </div>
                        )}
                        {att.type.startsWith('video/') && (
                          <div className="space-y-1">
                            <video src={att.url} controls className="w-full max-h-[350px] rounded-lg bg-black shadow-sm" />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate font-medium">🎬 {att.name}</span>
                          </div>
                        )}
                        {att.type === 'application/pdf' && (
                          <div className="space-y-2">
                            <div className="flex justify-between items-center bg-blue-50 dark:bg-blue-950/40 p-2 rounded-lg border border-blue-200 dark:border-blue-900/40">
                              <span className="text-xs font-bold text-blue-800 dark:text-blue-300 truncate">📄 {att.name}</span>
                              <a href={att.url} target="_blank" rel="noreferrer" className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold underline">
                                Mở tab mới ↗
                              </a>
                            </div>
                            <div className="w-full h-80 bg-slate-200 dark:bg-slate-900 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800">
                              <iframe src={`${att.url}#toolbar=1`} title="PDF Preview" className="w-full h-full" />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {quizzes.length > 0 && <QuizInteractive quizzes={quizzes} />}
              </div>
            </div>
          </div>

          {/* Danh sách bài viết đã xuất bản */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">📋 Các bài viết đã xuất bản</h3>
            <div className="space-y-3">
              {posts.length === 0 ? (
                <div className="text-xs text-slate-400 italic">Chưa có bài viết nào được xuất bản.</div>
              ) : (
                posts.map((post) => {
                  const postId = post._id || post.id;
                  return (
                    <div key={postId} className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/60 text-sm space-y-3">
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-semibold mr-2 border border-blue-200 dark:border-blue-800">
                            Lớp {post.grade}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-100">{post.title}</span>
                          {post.geogebraId && (
                            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium ml-2">
                              📐 GeoGebra: {post.geogebraId}
                            </span>
                          )}
                          {post.quizzes?.length > 0 && (
                            <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium ml-2">
                              ❓ ({post.quizzes.length} câu quiz)
                            </span>
                          )}
                        </div>
                        <button 
                          onClick={() => handleDeletePost(postId)} 
                          className="px-3 py-1 bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-200 dark:hover:bg-rose-900/60 rounded-lg text-xs font-semibold transition border border-rose-200 dark:border-rose-800/60 cursor-pointer"
                        >
                          🗑️ Xóa Bài
                        </button>
                      </div>

                      {/* Danh sách Bình luận */}
                      {post.comments && post.comments.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 space-y-1.5 pl-2">
                          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                            Bình luận ({post.comments.length})
                          </p>
                          {post.comments.map((comment) => {
                            const commentId = comment._id || comment.id;
                            return (
                              <div 
                                key={commentId} 
                                className="flex justify-between items-center bg-white dark:bg-slate-900/60 p-2 rounded-lg border border-slate-100 dark:border-slate-800 text-xs"
                              >
                                <div className="pr-2">
                                  <span className="font-bold text-slate-700 dark:text-slate-300">
                                    {comment.authorName || comment.author || 'Học sinh'}:
                                  </span>
                                  <span className="ml-1.5 text-slate-600 dark:text-slate-400">
                                    {comment.content || comment.text}
                                  </span>
                                </div>
                                <button
                                  onClick={() => handleDeleteComment(commentId, postId)}
                                  className="px-2 py-0.5 bg-red-50 dark:bg-red-950/30 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50 rounded font-medium transition cursor-pointer flex-shrink-0"
                                  title="Xóa bình luận này"
                                >
                                  Xóa
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QUẢN LÝ KẾT QUẢ NỘP BÀI CỦA HỌC SINH */}
      {activeTab === 'submissions' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
              📊 Danh Sách Bài Nộp Của Học Sinh ({submissions.length})
            </h3>
            <button
              onClick={fetchSubmissions}
              className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-lg transition"
            >
              🔄 Tải lại dữ liệu
            </button>
          </div>

          {loadingSubmissions ? (
            <div className="p-8 text-center text-slate-500">Đang tải danh sách bài làm...</div>
          ) : submissions.length === 0 ? (
            <div className="p-8 text-center text-slate-500">Chưa có học sinh nào nộp bài.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-100 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 font-bold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-3.5">#</th>
                    <th className="p-3.5">Họ và Tên Học sinh</th>
                    <th className="p-3.5">Bài đăng</th>
                    <th className="p-3.5">Điểm số</th>
                    <th className="p-3.5">Tỷ lệ đúng</th>
                    <th className="p-3.5">Thời gian nộp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {submissions.map((sub, i) => {
                    const percent = sub.totalQuestions > 0 ? Math.round((sub.score / sub.totalQuestions) * 100) : 0;
                    return (
                      <tr key={sub._id || i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-3.5 font-medium">{i + 1}</td>
                        <td className="p-3.5 font-bold text-slate-900 dark:text-slate-100">{sub.studentName}</td>
                        <td className="p-3.5 text-slate-600 dark:text-slate-400 font-medium">
                          {sub.postId?.title || 'Bài viết đã bị xóa'}
                        </td>
                        <td className="p-3.5 font-bold text-indigo-600 dark:text-indigo-400">
                          {sub.score}/{sub.totalQuestions}
                        </td>
                        <td className="p-3.5">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            percent >= 80
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                              : percent >= 50
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                          }`}>
                            {percent}%
                          </span>
                        </td>
                        <td className="p-3.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                          {new Date(sub.submittedAt).toLocaleString('vi-VN')}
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
};

export default AdminFeed;