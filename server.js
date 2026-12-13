const express = require('express');
const cors = require('cors');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const mongoose = require('mongoose');
const tex2svg = require('node-tikzjax').default;
const { buildTuitionMonths } = require('./tuition');
const { gradeExam, normalizeDurationMinutes, normalizePoints, normalizeQuestions, sanitizeQuestion } = require('./exam');

const execFileAsync = promisify(execFile);

// ==========================================
// KẾT NỐI MONGODB ATLAS CLOUD
// ==========================================
const MONGODB_URI = process.env.MONGODB_URI || "mongodb+srv://HuuPhuc:Huuphuc1511@cluster0.kf1zbxe.mongodb.net/edufee_db?retryWrites=true&w=majority";

mongoose.connect(MONGODB_URI, {
  serverSelectionTimeoutMS: 15000,
  family: 4
})
  .then(() => {
    console.log('✅ Đã kết nối thành công với MongoDB Atlas Cloud!');
    seedInitialStudents();
  })
  .catch(err => console.error('❌ Lỗi kết nối MongoDB:', err));

// 1. Schema Học sinh (Students)
const studentSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  grade: { type: String, required: true },
  feePerPeriod: { type: Number, default: 350000 },
  monthlyFee: { type: Number, default: 350000 },
  month: { type: String, default: '10/2026' },
  status: { type: String, default: 'UNPAID' },
  attendanceLogs: { type: Array, default: [] },
  paymentHistory: { type: Array, default: [] }
}, { timestamps: true });

const Student = mongoose.model('Student', studentSchema);

// 2. Schema Bài Viết (Posts)
const postSchema = new mongoose.Schema({
  id: { type: String, default: () => Date.now().toString() },
  title: { type: String, required: true },
  content: { type: String, required: true }, // Hỗ trợ Markdown/KaTeX
  author: { type: String, default: 'Thầy Phúc' },
  grade: { type: String, default: 'ALL' },
  attachments: { type: Array, default: [] },
  likes: { type: Number, default: 0 },
  
  // Tích hợp GeoGebra Applet
  geogebraId: { type: String, default: '' }, // Ví dụ: "m7v2wz8x" hoặc đường link GeoGebra

  createdAt: { type: Date, default: Date.now }
});
const Post = mongoose.model('Post', postSchema);

// 3. Schema Bài kiểm tra (Exams)
const questionSchema = new mongoose.Schema({
  id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  type: { type: String, enum: ['multiple_choice', 'true_false', 'short_answer'], default: 'multiple_choice' },
  points: { type: Number, default: 1 }, // Điểm/trọng số của câu hỏi
  question: { type: String, required: true }, // Nội dung câu hỏi (hỗ trợ KaTeX)
  options: [{ type: String }], // Lựa chọn trắc nghiệm hoặc 4 ý đúng/sai
  correctOption: { type: Number, default: 0 }, // Index đáp án đúng của trắc nghiệm
  correctAnswer: { type: String, default: '' }, // Đáp án dạng điền đáp số
  correctAnswers: [{ type: Boolean }], // 4 đáp án Đúng/Sai cho các ý a, b, c, d
  explanation: { type: String, default: '' }, // Lời giải chi tiết
  geogebraId: { type: String, default: '' }, // Mô hình GeoGebra riêng cho câu hỏi
  attachments: { type: Array, default: [] } // File/hình đính kèm riêng cho câu hỏi
}, { _id: false });

const examSchema = new mongoose.Schema({
  id: { type: String, default: () => Date.now().toString() },
  title: { type: String, required: true },
  grade: { type: String, default: 'ALL' },
  description: { type: String, default: '' },
  durationMinutes: { type: Number, default: 0 }, // 0 = không giới hạn thời gian làm bài
  questions: [questionSchema],
  createdAt: { type: Date, default: Date.now }
});
const Exam = mongoose.model('Exam', examSchema);

// 4. Schema Bình Luận (Comments)
const commentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  postId: { type: String, required: true },
  author: { type: String, default: 'Học sinh' },
  role: { type: String, default: 'student' },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
const Comment = mongoose.model('Comment', commentSchema);

// 5. Schema Kết Quả Nộp Bài Học Sinh (Submissions)
const submissionSchema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
  studentName: { type: String, required: true, trim: true },
  answers: [
    {
      questionIndex: { type: Number, required: true },
      userAnswer: { type: mongoose.Schema.Types.Mixed, default: '' },
      isCorrect: { type: Boolean, default: false }
    }
  ],
  score: { type: Number, required: true },
  totalPoints: { type: Number, default: 0 },
  totalQuestions: { type: Number, required: true },
  submittedAt: { type: Date, default: Date.now }
});
const Submission = mongoose.model('Submission', submissionSchema);

// Thư viện Cloudinary & Storage
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// ==========================================
// 1. KHỞI TẠO EXPRESS APP & MIDDLEWARE CƠ BẢN
// ==========================================
const app = express();
app.use(cors());
app.use(express.json());

// ==========================================
// 2. CẤU HÌNH CLOUDINARY (LƯU TẢI FILE MÂY)
// ==========================================
cloudinary.config({
  cloud_name: 'cj8k6qmg',
  api_key: '312531395222632',
  api_secret: 'bYl03ernzb3Iqd_EAwNKQyKWMXY'
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'edufee_uploads',
    resource_type: 'auto',
    public_id: (req, file) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      return uniqueSuffix;
    }
  }
});

const upload = multer({ storage });

// ==========================================
// 3. CẤU HÌNH AUTH & THÔNG TIN NGÂN HÀNG
// ==========================================
const JWT_SECRET = 'edufee_math_classic_secret_key_2026';
const ADMIN_PASSWORD_HASH = bcrypt.hashSync('15112006', 10);

const BANK_CONFIG = {
  bankId: "970418",
  accountNo: "8813196135",
  accountName: "THAI HUU PHUC",
};

// ==========================================
// 4. HÀM TỰ ĐỘNG SYNC DỮ LIỆU CŨ LÊN MONGODB
// ==========================================
async function seedInitialStudents() {
  try {
    const count = await Student.countDocuments();
    if (count === 0) {
      const jsonPath = path.join(__dirname, 'data', 'students.json');
      if (fs.existsSync(jsonPath)) {
        const rawData = fs.readFileSync(jsonPath, 'utf-8');
        const students = JSON.parse(rawData || '[]');
        if (students.length > 0) {
          await Student.insertMany(students);
          console.log('📦 Đã tự động chuyển dữ liệu từ students.json lên MongoDB Atlas!');
        }
      }
    }
  } catch (err) {
    console.error('Lỗi khi seed dữ liệu học sinh:', err);
  }
}

const authenticateAdmin = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Yêu cầu đăng nhập Admin.' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Phiên đăng nhập không hợp lệ.' });
    req.user = user;
    next();
  });
};

// Đề công khai không kèm đáp án; admin đăng nhập nhận đề đầy đủ để sửa.
const isAdminRequest = (req) => {
  const token = (req.headers['authorization'] || '').split(' ')[1];
  if (!token) return false;
  try {
    jwt.verify(token, JWT_SECRET);
    return true;
  } catch {
    return false;
  }
};

const lookupLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 10,
  message: { error: 'Thao tác quá nhanh. Vui lòng thử lại sau 1 phút.' }
});

const latexLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Vẽ hình quá nhanh. Vui lòng thử lại sau 1 phút.' }
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/tikz-fonts', express.static(path.join(__dirname, 'node_modules', 'node-tikzjax', 'css')));

// API BIÊN DỊCH LATEX/TIKZ THÀNH SVG (có cache để không biên dịch lại)
const latexCache = new Map();
let latexQueue = Promise.resolve();
const TIKZ_LIBRARIES = 'arrows.meta,calc,angles,quotes,intersections,patterns,positioning,shapes.geometric,matrix,decorations.markings,decorations.pathreplacing,3d,perspective,through,fit,backgrounds';
// Thư viện chỉ TeX Live/MiKTeX có; bundle tikzjax không chứa nên không đưa vào TIKZ_LIBRARIES.
const FULL_TIKZ_LIBRARIES = `${TIKZ_LIBRARIES},shapes.misc,shapes.arrows,chains,trees,mindmap,decorations.text,decorations.fractals,topaths,automata`;
// tkz-euclide, fillbetween (pgfplots library) và tiếng Việt có dấu cần TeX Live/MiKTeX đầy đủ.
const LATEX_REQUIRES_FULL = /\\usepackage(?:\[[^\]]*\])?\{tkz-|\\usepackage(?:\[[^\]]*\])?\{pgf-pie\}|\\usepackage(?:\[[^\]]*\])?\{chemfig\}|\\usepgfplotslibrary\b|\\tkzTab\b|\\chemfig\b|\\(?:pie|pieDonut)\b|\\polylongdiv\b|\\begin\{venndiagram|\\multirow\b|[\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u1EF9]/;
let fullTeXAvailable;

function latexInputError(message) {
  const error = new Error(message);
  error.userMessage = message;
  return error;
}

async function hasFullTeX() {
  if (fullTeXAvailable !== undefined) return fullTeXAvailable;
  try {
    await execFileAsync('latex', ['--version'], { timeout: 5000 });
    await execFileAsync('dvisvgm', ['--version'], { timeout: 5000 });
    fullTeXAvailable = true;
  } catch {
    fullTeXAvailable = false;
  }
  if (fullTeXAvailable) console.log('✅ Dùng LaTeX/MiKTeX đầy đủ để vẽ hình.');
  else console.log('ℹ️ Không thấy latex/dvisvgm, dùng node-tikzjax (thiếu tkz-euclide, fillbetween, tiếng Việt).');
  return fullTeXAvailable;
}

function buildStandaloneSource(code) {
  if (/\\begin\{document\}/.test(code)) return code;

  // Lệnh chỉ dùng được ở preamble (giáo viên hay dán kèm khi copy hình từ file .tex).
  const preamblePattern = /\\(?:documentclass|usepackage|usetikzlibrary|usepgfplotslibrary|pgfplotsset)(?:\[[^\]]*\])?\{[^{}]*\}/g;
  const preamble = [...new Set(code.match(preamblePattern) || [])].join('\n');
  const body = code.replace(preamblePattern, '').trim();
  const usesPgfplots = /\\begin\{(?:axis|polaraxis|semilogxaxis|semilogyaxis|loglogaxis)\}|\\addplot\b|\\pgfplotstableread\b|\\usepgfplotslibrary\b/.test(code)
    || /\\usepackage(?:\[[^\]]*\])?\{pgfplots\}/.test(code);
  const usesTkz = /\\tkz[A-Z]/.test(code);
  const usesTkzTab = /\\tkzTab/.test(code);
  const usesPie = /\\(?:pie|pieDonut)\b/.test(code);
  const usesChemfig = /\\chemfig\b/.test(code);
  const usesTdplot = /\\(?:tdplotsetmaincoords|tdplot_main_coords|tdplotsetrotatedcoords)\b/.test(code);
  const usesPolynom = /\\polylongdiv\b|\\usepackage(?:\[[^\]]*\])?\{polynom\}/.test(code);
  const usesVenn = /\\begin\{venndiagram|\\usepackage(?:\[[^\]]*\])?\{venndiagram\}/.test(code);
  const usesMultirow = /\\multirow\b|\\usepackage(?:\[[^\]]*\])?\{multirow\}/.test(code);
  const usesVietnamese = /[\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u1EF9]/.test(code);
  // Gói giáo viên đã tự nạp thì không nạp lại (tránh option clash).
  const loaded = new Set((preamble.match(/\\usepackage(?:\[[^\]]*\])?\{[^{}]*\}/g) || [])
    .flatMap((cmd) => cmd.slice(cmd.indexOf('{') + 1, -1).split(',').map((name) => name.trim())));
  const pkg = (name) => (loaded.has(name) ? '' : `\\usepackage{${name}}`);
  const vietnamesePreamble = usesVietnamese
    ? [loaded.has('inputenc') ? '' : '\\usepackage[utf8]{inputenc}', loaded.has('fontenc') ? '' : '\\usepackage[T5]{fontenc}'].filter(Boolean).join('\n')
    : '';

  return [
    '\\documentclass[border=2pt]{standalone}',
    vietnamesePreamble,
    pkg('amsmath'),
    pkg('amssymb'),
    pkg('tikz'),
    `\\usetikzlibrary{${FULL_TIKZ_LIBRARIES}}`,
    usesPgfplots ? pkg('pgfplots') : '',
    usesTkz ? pkg('tkz-euclide') : '',
    usesTkzTab ? pkg('tkz-tab') : '',
    usesPie ? pkg('pgf-pie') : '',
    usesChemfig ? pkg('chemfig') : '',
    usesTdplot ? pkg('tikz-3dplot') : '',
    usesPolynom ? pkg('polynom') : '',
    usesVenn ? pkg('venndiagram') : '',
    usesMultirow ? pkg('multirow') : '',
    preamble,
    '\\begin{document}',
    body,
    '\\end{document}'
  ].filter(Boolean).join('\n');
}

async function renderLatexFull(code) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edufee-tex-'));
  try {
    fs.writeFileSync(path.join(dir, 'input.tex'), buildStandaloneSource(code), 'utf8');
    await execFileAsync('latex', ['-interaction=nonstopmode', '-halt-on-error', '-no-shell-escape', 'input.tex'], { cwd: dir, timeout: 30000, maxBuffer: 1e7 });
    await execFileAsync('dvisvgm', ['--no-fonts', '--exact', 'input.dvi', '-o', 'output.svg'], { cwd: dir, timeout: 30000, maxBuffer: 1e7 });
    return fs.readFileSync(path.join(dir, 'output.svg'), 'utf8')
      .replace(/^<\?xml[^>]*\?>\s*/i, '')
      .replace(/<!DOCTYPE[^>]*>\s*/i, '');
  } catch (error) {
    const log = `${error.stdout || ''}\n${error.stderr || ''}`;
    // Lấy lỗi cụ thể đầu tiên; "! Emergency stop." chỉ là hệ quả, không có ích.
    const line = log.split('\n').map((l) => l.trim())
      .filter((l) => l.startsWith('!') && !/^! Emergency stop\b/.test(l))[0];
    throw latexInputError(line ? `LaTeX lỗi: ${line.slice(1).trim().slice(0, 200)}` : 'Không biên dịch được hình LaTeX. Kiểm tra cú pháp.');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function renderLatexTikzJax(code) {
  // node-tikzjax bundle hỗ trợ pgfplots tối đa compat=1.16
  code = code.replace(/compat\s*=\s*(1\.(1[7-9]|[2-9]\d)|[2-9](?:\.\d+)?)/g, 'compat=1.16');
  const needsPgfplots = /\\begin\{axis\}|\\begin\{semilogxaxis\}|\\begin\{semilogyaxis\}|\\begin\{loglogaxis\}|\\addplot\b|\\pgfplotstableread\b/.test(code)
    && !/\\usepackage(?:\[[^\]]*\])?\{pgfplots\}/.test(code);
  if (needsPgfplots) code = '\\usepackage{pgfplots}\n\\pgfplotsset{compat=1.16}\n' + code;
  const needs3d = /\\(?:tdplotsetmaincoords|tdplot_main_coords|tdplotsetrotatedcoords)\b/.test(code)
    && !/\\usepackage(?:\[[^\]]*\])?\{tikz-3dplot\}/.test(code);
  if (needs3d) code = '\\usepackage{tikz-3dplot}\n' + code;

  const documentMatch = code.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const preamblePattern = /\\(?:usepackage|usetikzlibrary|pgfplotsset)(?:\[[^\]]*\])?\{[^}]*\}/g;
  const preamble = (code.match(preamblePattern) || []).join('\n');
  const body = documentMatch
    ? documentMatch[1]
    : code.replace(/\\documentclass(?:\[[^\]]*\])?\{[^}]*\}/g, '').replace(preamblePattern, '');
  const source = `\\begin{document}\n${body}\n\\end{document}`;

  // node-tikzjax không chạy song song an toàn, nên xếp hàng từng hình.
  const task = latexQueue.then(() => tex2svg(source, {
    showConsole: false,
    addToPreamble: preamble,
    tikzLibraries: TIKZ_LIBRARIES,
    embedFontCss: true,
    fontCssUrl: '/tikz-fonts/fonts.css'
  }));
  latexQueue = task.catch(() => {});
  return task;
}

async function renderLatex(code) {
  if (latexCache.has(code)) return latexCache.get(code);

  let svg;
  if (await hasFullTeX()) {
    try {
      svg = await renderLatexFull(code);
    } catch (error) {
      // Gói hiếm/máy thiếu package: thử lại bằng bundle tikzjax trước khi báo lỗi.
      if (LATEX_REQUIRES_FULL.test(code)) throw error;
      try {
        svg = await renderLatexTikzJax(code);
      } catch {
        throw error;
      }
    }
  } else {
    if (LATEX_REQUIRES_FULL.test(code)) {
      throw latexInputError('Hình này cần TeX Live/MiKTeX (tkz-euclide, fillbetween, tiếng Việt có dấu) nhưng server chưa có latex/dvisvgm. Cài trên Linux: sudo apt install texlive-latex-extra texlive-pictures texlive-lang-other dvisvgm; rồi restart server.');
    }
    svg = await renderLatexTikzJax(code);
  }

  if (latexCache.size >= 100) latexCache.delete(latexCache.keys().next().value);
  latexCache.set(code, svg);
  return svg;
}

app.post('/api/render-latex', latexLimiter, async (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!code) {
    return res.status(400).json({ success: false, message: 'Chưa có mã LaTeX.' });
  }
  if (code.length > 5000) {
    return res.status(413).json({ success: false, message: 'Mã LaTeX quá dài (tối đa 5000 ký tự).' });
  }

  try {
    const svg = await renderLatex(code);
    res.json({ success: true, svg });
  } catch (error) {
    console.error('Lỗi biên dịch LaTeX:', error.message);
    res.status(422).json({ success: false, message: error.userMessage || 'Mã LaTeX không hợp lệ. Kiểm tra cú pháp; pgfplots dùng compat=1.16.' });
  }
});

// API UPLOAD FILE LÊN CLOUDINARY
app.post('/api/upload', authenticateAdmin, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Chưa chọn file để tải lên.' });
    }
    const originalFileName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const fileUrl = req.file.path; 

    res.json({
      success: true,
      fileUrl,
      fileName: originalFileName,
      fileType: req.file.mimetype
    });
  } catch (error) {
    console.error('Lỗi upload file Cloudinary:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi tải file lên Cloudinary.' });
  }
});

// ==========================================
// 5. API PUBLIC: TRA CỨU HỌC SINH (DÙNG MONGODB)
// ==========================================
app.post('/api/public/lookup', lookupLimiter, async (req, res) => {
  try {
    const { fullName, grade } = req.body;
    if (!fullName || !grade) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ Họ tên và Lớp.' });
    }

    const student = await Student.findOne({
      name: new RegExp(`^${fullName.trim()}$`, 'i'),
      grade: String(grade).trim()
    });

    if (!student) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin học sinh khớp dữ liệu.' });
    }

    const logs = student.attendanceLogs || [];
    const attendedPeriods = logs.filter(l => l.status === 'PRESENT').length;
    const totalFee = Number(student.monthlyFee) || 0;

    const params = new URLSearchParams({
      amount: String(totalFee),
      addInfo: `Hoc phi Thang ${student.month || '10/2026'} ${student.name} Lop ${student.grade}`,
      accountName: BANK_CONFIG.accountName,
    });
    const qrUrl = `https://img.vietqr.io/image/${BANK_CONFIG.bankId}-${BANK_CONFIG.accountNo}-compact2.png?${params.toString()}`;

    res.json({
      id: student.id,
      name: student.name,
      grade: student.grade,
      month: student.month || '10/2026',
      monthlyFee: totalFee,
      feePerPeriod: student.feePerPeriod || 0,
      status: student.status,
      attendedPeriods,
      totalFee,
      qrUrl,
      attendanceLogs: logs,
      tuitionMonths: buildTuitionMonths(student),
      paymentHistory: student.paymentHistory || []
    });
  } catch (error) {
    res.status(500).json({ error: 'Lỗi tra cứu thông tin học sinh.' });
  }
});

// ==========================================
// 6. API AUTH: ĐĂNG NHẬP ADMIN
// ==========================================
app.post('/api/auth/login', (req, res) => {
  const { password } = req.body;
  if (!password || !bcrypt.compareSync(password, ADMIN_PASSWORD_HASH)) {
    return res.status(400).json({ error: 'Mật khẩu quản trị không chính xác.' });
  }
  const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, message: 'Đăng nhập thành công.' });
});

// ==========================================
// 7. API ADMIN: LẤY DANH SÁCH HỌC SINH
// ==========================================
app.get('/api/students', authenticateAdmin, async (req, res) => {
  try {
    const students = await Student.find().sort({ id: 1 });
    const data = students.map(s => {
      const logs = s.attendanceLogs || [];
      const attendedPeriods = logs.filter(l => l.status === 'PRESENT').length;
      const totalFee = Number(s.monthlyFee) || 0;

      const params = new URLSearchParams({
        amount: String(totalFee),
        addInfo: `Hoc phi Thang ${s.month || '10/2026'} ${s.name} Lop ${s.grade}`,
        accountName: BANK_CONFIG.accountName,
      });
      const qrUrl = `https://img.vietqr.io/image/${BANK_CONFIG.bankId}-${BANK_CONFIG.accountNo}-compact2.png?${params.toString()}`;

      return { 
        ...s.toObject(), 
        paymentHistory: s.paymentHistory || [],
        tuitionMonths: buildTuitionMonths(s),
        attendedPeriods, 
        totalFee, 
        qrUrl 
      };
    });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi máy chủ khi lấy danh sách học sinh.' });
  }
});

// ==========================================
// 8. API ADMIN: THÊM HỌC SINH MỚI
// ==========================================
app.post('/api/students', authenticateAdmin, async (req, res) => {
  try {
    const { name, grade, monthlyFee, feePerPeriod, month, status } = req.body;
    if (!name || !grade) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ tên và lớp.' });
    }

    const maxStudent = await Student.findOne().sort({ id: -1 });
    const nextId = maxStudent ? maxStudent.id + 1 : 1;

    const newStudent = new Student({
      id: nextId,
      name: name.trim(),
      grade: String(grade).trim(),
      feePerPeriod: Number(feePerPeriod) || Number(monthlyFee) || 350000,
      monthlyFee: Number(monthlyFee) || 350000,
      month: month || '10/2026',
      status: status || 'UNPAID',
      attendanceLogs: [],
      paymentHistory: []
    });

    await newStudent.save();
    res.status(201).json(newStudent);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi thêm học sinh mới.' });
  }
});

// ==========================================
// 9. API ADMIN: CẬP NHẬT THÔNG TIN HỌC SINH
// ==========================================
app.patch('/api/students/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, grade, monthlyFee, feePerPeriod, month, status } = req.body;

    const student = await Student.findOne({ id: Number(id) });
    if (!student) return res.status(404).json({ error: 'Không tìm thấy học sinh.' });

    if (name !== undefined) student.name = name.trim();
    if (grade !== undefined) student.grade = String(grade).trim();
    if (feePerPeriod !== undefined) student.feePerPeriod = Math.max(0, Number(feePerPeriod));
    if (monthlyFee !== undefined) student.monthlyFee = Math.max(0, Number(monthlyFee));
    if (month !== undefined) student.month = String(month).trim();
    if (status !== undefined) student.status = status;

    await student.save();
    res.json(student);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi cập nhật học sinh.' });
  }
});

// ==========================================
// 10. API ADMIN: CẬP NHẬT HỌC PHÍ NHIỀU THÁNG CỦA MỘT HỌC SINH
// ==========================================
app.patch('/api/students/:id/tuition', authenticateAdmin, async (req, res) => {
  try {
    const { updates } = req.body;
    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({ error: 'Dữ liệu học phí không hợp lệ.' });
    }

    const student = await Student.findOne({ id: Number(req.params.id) });
    if (!student) return res.status(404).json({ error: 'Không tìm thấy học sinh.' });
    if (!student.paymentHistory) student.paymentHistory = [];

    for (const item of updates) {
      if (!item) continue;
      const month = String(item.month || '').trim();
      if (!month) continue;
      const status = item.status === 'PAID' ? 'PAID' : 'UNPAID';
      const amount = item.amount === undefined ? undefined : Math.max(0, Number(item.amount) || 0);

      if (month === student.month) {
        student.status = status;
        if (amount !== undefined) student.monthlyFee = amount;
        continue;
      }

      const idx = student.paymentHistory.findIndex(p => p && p.month === month);
      const entry = {
        month,
        status,
        archivedAt: new Date().toISOString()
      };
      if (amount !== undefined) entry.monthlyFee = amount;
      if (idx >= 0) student.paymentHistory[idx] = { ...student.paymentHistory[idx], ...entry };
      else student.paymentHistory.push({ monthlyFee: student.monthlyFee, ...entry });
    }

    student.markModified('paymentHistory');
    await student.save();
    res.json({ id: student.id, tuitionMonths: buildTuitionMonths(student) });
  } catch (error) {
    res.status(500).json({ error: 'Lỗi cập nhật học phí nhiều tháng.' });
  }
});

// ==========================================
// 10. API ADMIN: XÓA HỌC SINH
// ==========================================
app.delete('/api/students/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const deletedStudent = await Student.findOneAndDelete({ id: Number(id) });

    if (!deletedStudent) return res.status(404).json({ error: 'Không tìm thấy học sinh cần xóa.' });

    res.json({ message: 'Đã xóa học sinh thành công.', student: deletedStudent });
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi xóa học sinh.' });
  }
});

// ==========================================
// API XÓA BÌNH LUẬN (CHỈ DÀNH CHO ADMIN)
// ==========================================
app.delete('/api/comments/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    let deletedComment = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      deletedComment = await Comment.findByIdAndDelete(id);
    }
    if (!deletedComment) {
      deletedComment = await Comment.findOneAndDelete({ id: String(id) });
    }

    if (!deletedComment) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bình luận cần xóa.' });
    }

    res.json({ success: true, message: 'Đã xóa bình luận thành công.', commentId: id });
  } catch (error) {
    console.error('Lỗi khi xóa bình luận:', error);
    res.status(500).json({ success: false, message: 'Lỗi server khi xử lý xóa bình luận.' });
  }
});

// ==========================================
// 11. API ADMIN: THAO TÁC HÀNG LOẠT
// ==========================================
app.post('/api/students/batch', authenticateAdmin, async (req, res) => {
  try {
    const { ids, action, status } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: 'Danh sách ID không hợp lệ.' });

    if (action === 'DELETE') {
      await Student.deleteMany({ id: { $in: ids } });
    } else if (action === 'UPDATE_STATUS') {
      await Student.updateMany({ id: { $in: ids } }, { $set: { status: status || 'PAID' } });
    }

    res.json({ message: 'Xử lý hàng loạt thành công.', totalAffected: ids.length });
  } catch (error) {
    res.status(500).json({ error: 'Lỗi xử lý hàng loạt.' });
  }
});

// ==========================================
// 12. API ADMIN: ĐIỂM DANH THEO LỚP & NGÀY
// ==========================================
app.post('/api/attendance/batch', authenticateAdmin, async (req, res) => {
  try {
    const { date, records, note } = req.body;
    if (!date || !Array.isArray(records)) return res.status(400).json({ error: 'Dữ liệu điểm danh không hợp lệ.' });

    for (const rec of records) {
      const student = await Student.findOne({ id: rec.studentId });
      if (student) {
        if (!student.attendanceLogs) student.attendanceLogs = [];
        const existingIdx = student.attendanceLogs.findIndex(l => l.date === date);
        const logItem = { date, status: rec.status, note: note || 'Buổi học định kỳ' };
        
        if (existingIdx >= 0) {
          student.attendanceLogs[existingIdx] = logItem;
        } else {
          student.attendanceLogs.push(logItem);
        }
        
        student.markModified('attendanceLogs');
        await student.save();
      }
    }

    res.json({ message: 'Lưu điểm danh thành công.', total: records.length });
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lưu điểm danh.' });
  }
});

// ==========================================
// 13. API ADMIN: ROLLOVER CHUYỂN THÁNG HỌC PHÍ
// ==========================================
app.post('/api/students/rollover', authenticateAdmin, async (req, res) => {
  try {
    const { targetMonth } = req.body;
    if (!targetMonth) {
      return res.status(400).json({ error: 'Vui lòng cung cấp tháng mục tiêu (VD: 11/2026).' });
    }

    const students = await Student.find();
    const nextMonth = String(targetMonth).trim();

    for (const student of students) {
      // Giữ trạng thái/số tiền nếu tháng mới đã được đặt trước qua "học phí nhiều tháng".
      const existingTarget = (student.paymentHistory || []).find(p => p && p.month === nextMonth);
      const history = (student.paymentHistory || []).filter(
        p => p && p.month !== nextMonth && p.month !== student.month
      );

      history.push({
        month: student.month || 'Không xác định',
        monthlyFee: student.monthlyFee,
        status: student.status,
        archivedAt: new Date().toISOString()
      });

      student.month = nextMonth;
      student.status = existingTarget?.status === 'PAID' ? 'PAID' : 'UNPAID';
      if (existingTarget && existingTarget.monthlyFee !== undefined) {
        student.monthlyFee = Math.max(0, Number(existingTarget.monthlyFee) || 0);
      }
      student.paymentHistory = history;
      student.markModified('paymentHistory');
      
      await student.save();
    }

    res.json({
      message: `Đã chuyển thành công ${students.length} học sinh sang tháng ${nextMonth}.`,
      count: students.length,
      targetMonth: nextMonth
    });
  } catch (error) {
    console.error('Lỗi khi thực hiện Rollover:', error);
    res.status(500).json({ error: 'Có lỗi xảy ra khi thực hiện chuyển tháng.' });
  }
});

// ==========================================
// 14. BÀI KIỂM TRA & BÀI NỘP
// ==========================================

// GET /api/exams - Học sinh nhận đề không kèm đáp án; admin nhận đầy đủ.
app.get('/api/exams', async (req, res) => {
  try {
    const { grade } = req.query;
    const query = (grade && grade !== 'ALL') ? { grade: String(grade) } : {};
    const exams = await Exam.find(query).sort({ createdAt: -1 }).lean();
    const admin = isAdminRequest(req);

    const data = exams.map((exam) => ({
      ...exam,
      totalPoints: Math.round((exam.questions || []).reduce((sum, question) => sum + normalizePoints(question.points), 0) * 100) / 100,
      questions: (exam.questions || []).map((question) => (admin ? question : sanitizeQuestion(question)))
    }));

    res.json({ success: true, data });
  } catch (error) {
    console.error('Lỗi lấy bài kiểm tra:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi lấy danh sách bài kiểm tra.' });
  }
});

// POST /api/exams - Tạo bài kiểm tra mới
app.post('/api/exams', authenticateAdmin, async (req, res) => {
  try {
    const { title, grade, description, durationMinutes, questions } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập tên bài kiểm tra.' });
    }

    const cleanedQuestions = normalizeQuestions(questions);
    if (!cleanedQuestions) {
      return res.status(400).json({ success: false, message: 'Đề cần ít nhất 1 câu hỏi hợp lệ và đầy đủ đáp án.' });
    }

    const newExam = new Exam({
      id: Date.now().toString(),
      title: String(title).trim(),
      grade: String(grade || 'ALL'),
      description: String(description || '').trim(),
      durationMinutes: normalizeDurationMinutes(durationMinutes),
      questions: cleanedQuestions,
      createdAt: new Date()
    });

    await newExam.save();
    res.status(201).json({ success: true, data: newExam, message: 'Đã lưu bài kiểm tra!' });
  } catch (error) {
    console.error('Lỗi tạo bài kiểm tra:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi tạo bài kiểm tra.' });
  }
});

// PUT /api/exams/:id - Cập nhật bài kiểm tra
app.put('/api/exams/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, grade, description, durationMinutes, questions } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập tên bài kiểm tra.' });
    }

    const cleanedQuestions = normalizeQuestions(questions);
    if (!cleanedQuestions) {
      return res.status(400).json({ success: false, message: 'Đề cần ít nhất 1 câu hỏi hợp lệ và đầy đủ đáp án.' });
    }

    const updateData = {
      title: String(title).trim(),
      grade: String(grade || 'ALL'),
      description: String(description || '').trim(),
      durationMinutes: normalizeDurationMinutes(durationMinutes),
      questions: cleanedQuestions
    };

    let updatedExam = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      updatedExam = await Exam.findByIdAndUpdate(id, updateData, { new: true });
    }
    if (!updatedExam) {
      updatedExam = await Exam.findOneAndUpdate({ id: String(id) }, updateData, { new: true });
    }
    if (!updatedExam) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài kiểm tra.' });
    }

    res.json({ success: true, data: updatedExam, message: 'Đã cập nhật bài kiểm tra!' });
  } catch (error) {
    console.error('Lỗi cập nhật bài kiểm tra:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi cập nhật bài kiểm tra.' });
  }
});

// DELETE /api/exams/:id - Xóa bài kiểm tra và bài nộp liên quan
app.delete('/api/exams/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    let deletedExam = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      deletedExam = await Exam.findByIdAndDelete(id);
    }
    if (!deletedExam) {
      deletedExam = await Exam.findOneAndDelete({ id: String(id) });
    }
    if (!deletedExam) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài kiểm tra.' });
    }

    await Submission.deleteMany({ examId: deletedExam._id });
    res.json({ success: true, message: 'Đã xóa bài kiểm tra và bài nộp liên quan.' });
  } catch (error) {
    console.error('Lỗi xóa bài kiểm tra:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi xóa bài kiểm tra.' });
  }
});

// POST /api/submissions - Học sinh nộp bài, server tự chấm điểm
app.post('/api/submissions', async (req, res) => {
  try {
    const { examId, studentName, answers } = req.body;

    if (!examId || !studentName || !String(studentName).trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp đầy đủ tên học sinh và bài kiểm tra.' });
    }

    const exam = mongoose.Types.ObjectId.isValid(String(examId))
      ? await Exam.findById(examId)
      : await Exam.findOne({ id: String(examId) });
    if (!exam) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài kiểm tra.' });
    }

    const graded = gradeExam(exam.questions, answers);
    const newSubmission = new Submission({
      examId: exam._id,
      studentName: String(studentName).trim(),
      ...graded,
      submittedAt: new Date()
    });
    await newSubmission.save();

    const review = exam.questions.map((question) => ({
      id: question.id,
      type: question.type,
      points: question.points,
      question: question.question,
      options: question.options,
      correctOption: question.correctOption,
      correctAnswer: question.correctAnswer,
      correctAnswers: question.correctAnswers,
      explanation: question.explanation,
      geogebraId: question.geogebraId,
      attachments: question.attachments
    }));

    res.status(201).json({ success: true, message: 'Nộp bài thành công!', data: newSubmission, review });
  } catch (error) {
    console.error('Lỗi khi lưu bài nộp:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi lưu bài làm.' });
  }
});

// GET /api/submissions - Admin xem kết quả làm bài
app.get('/api/submissions', authenticateAdmin, async (req, res) => {
  try {
    const { examId } = req.query;
    const filter = { examId: { $exists: true } };
    if (examId && mongoose.Types.ObjectId.isValid(examId)) filter.examId = examId;

    const submissions = await Submission.find(filter)
      .populate('examId', 'title')
      .sort({ submittedAt: -1 });

    res.json({ success: true, data: submissions });
  } catch (error) {
    console.error('Lỗi khi lấy bài nộp:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi lấy danh sách bài nộp.' });
  }
});

// ==========================================
// 15. EDUFEED API ENDPOINTS
// ==========================================
app.get('/api/posts', async (req, res) => {
  try {
    const { grade } = req.query;
    const query = (grade && grade !== 'ALL') ? { grade: String(grade) } : {};
    const posts = await Post.find(query).sort({ createdAt: -1 }).lean();

    const postsWithComments = await Promise.all(
      posts.map(async (post) => {
        const comments = await Comment.find({ 
          $or: [
            { postId: String(post.id) },
            { postId: String(post._id) }
          ]
        }).sort({ createdAt: 1 });
        return { ...post, comments };
      })
    );

    res.json({ success: true, data: postsWithComments });
  } catch (error) {
    console.error('Lỗi lấy bài viết:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi lấy danh sách bài viết.' });
  }
});

// POST /api/posts - Tạo bài viết mới kèm GeoGebra
app.post('/api/posts', authenticateAdmin, async (req, res) => {
  try {
    const { title, content, grade, attachments, geogebraId } = req.body;
    if (!title || !content || !grade) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ tiêu đề, nội dung và khối lớp.' });
    }

    const newPost = new Post({
      id: Date.now().toString(),
      title: title.trim(),
      content: content.trim(),
      grade: String(grade),
      attachments: attachments || [],
      geogebraId: geogebraId ? geogebraId.trim() : '',
      likes: 0,
      createdAt: new Date()
    });

    await newPost.save();
    res.status(201).json({ success: true, data: newPost, message: 'Đăng bài viết thành công!' });
  } catch (error) {
    console.error('Lỗi khi tạo bài viết:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi đăng bài viết.' });
  }
});

// PUT /api/posts/:id - Cập nhật bài viết hiện có
app.put('/api/posts/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, grade, attachments, geogebraId } = req.body;

    let updatedPost = null;
    const updateData = {
      title: title?.trim(),
      content: content?.trim(),
      grade: grade ? String(grade) : undefined,
      attachments: attachments || [],
      geogebraId: geogebraId ? geogebraId.trim() : ''
    };

    if (mongoose.Types.ObjectId.isValid(id)) {
      updatedPost = await Post.findByIdAndUpdate(id, updateData, { new: true });
    }
    if (!updatedPost) {
      updatedPost = await Post.findOneAndUpdate({ id: String(id) }, updateData, { new: true });
    }

    if (!updatedPost) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết.' });
    }

    res.json({ success: true, data: updatedPost, message: 'Cập nhật bài viết thành công!' });
  } catch (error) {
    console.error('Lỗi cập nhật bài viết:', error);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi cập nhật bài viết.' });
  }
});

app.delete('/api/posts/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    let deletedPost = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      deletedPost = await Post.findByIdAndDelete(id);
    }
    if (!deletedPost) {
      deletedPost = await Post.findOneAndDelete({ id: String(id) });
    }

    if (!deletedPost) return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết.' });

    await Comment.deleteMany({ postId: String(id) });
    res.json({ success: true, message: 'Đã xóa bài viết và bình luận liên quan thành công.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi xóa bài viết.' });
  }
});

app.post('/api/posts/:id/like', async (req, res) => {
  try {
    const { id } = req.params;
    const post = await Post.findOne({ id: String(id) });
    if (!post) return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết.' });

    post.likes = (post.likes || 0) + 1;
    await post.save();
    res.json({ success: true, data: post });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi thả tim.' });
  }
});

app.get('/api/posts/:id/comments', async (req, res) => {
  try {
    const { id } = req.params;
    const comments = await Comment.find({ 
      $or: [{ postId: String(id) }] 
    }).sort({ createdAt: 1 });
    res.json({ success: true, data: comments });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi lấy bình luận.' });
  }
});

app.post('/api/posts/:id/comments', async (req, res) => {
  try {
    const { id } = req.params;
    const { author, text, isAdmin } = req.body;

    if (!text || text.trim() === '') {
      return res.status(400).json({ success: false, message: 'Nội dung bình luận không được để trống.' });
    }

    const newComment = new Comment({
      id: Date.now().toString(),
      postId: String(id),
      author: author && author.trim() !== '' ? author.trim() : 'Học sinh',
      role: isAdmin ? 'teacher' : 'student',
      text: text.trim(),
      createdAt: new Date()
    });

    await newComment.save();
    res.status(201).json({ success: true, data: newComment });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi gửi bình luận.' });
  }
});

// ==========================================
// 16. CẤU HÌNH PHỤC VỤ FRONTEND REACT (DIST)
// ==========================================
app.use(express.static(path.join(__dirname, 'client', 'dist')));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ success: false, message: 'API Endpoint không tồn tại' });
  }
  res.sendFile(path.join(__dirname, 'client', 'dist', 'index.html'));
});

// KHỞI CHẠY SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`🚀 EduFee Server running on port ${PORT}`));