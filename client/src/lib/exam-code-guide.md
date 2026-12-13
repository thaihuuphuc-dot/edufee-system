# Hướng dẫn gửi AI code đề cho EduFee

Dùng nguyên khối **Prompt mẫu** dưới đây, thay phần cuối bằng yêu cầu đề bạn muốn.
AI trả về mã đúng định dạng thì dán vào mục **📥 Nhập đề từ LaTeX** trong Ngân hàng bài kiểm tra,
bấm **Thay thế toàn bộ đề** (hoặc **Thêm vào đề hiện tại**) là có luôn câu hỏi, đáp án đúng, điểm từng câu và lời giải.

---

## Prompt mẫu (copy từ đây gửi AI)

Bạn là giáo viên Toán. Hãy soạn đề kiểm tra theo đúng định dạng **EduFee Exam Code** sau đây.
Chỉ trả về mã đề, không giải thích thêm.

QUY TẮC BẮT BUỘC:

1. Mỗi câu bắt đầu bằng `Câu N.` (N = 1, 2, 3...).
2. Đầu đề có thể ghi khối, mô tả và thời gian bằng các lệnh:
   - `\khoi{8}` — khối lớp 6, 7, 8, 9, 10, 11 hoặc 12.
   - `\mota{...}` — mô tả ngắn của đề.
   - `\thoigian{45}` — số phút làm bài; `\thoigian{0}` là không giới hạn.
   - `\tieude{...}` — tiêu đề; nếu không có thì dòng chữ đầu tiên trước `Câu 1.` là tiêu đề.
3. Mỗi câu kết thúc bằng một dòng `\diem{số_điểm}`.
   - Điểm có thể là số nguyên hoặc số lẻ: `\diem{1}`, `\diem{0.5}`, `\diem{2.5}`.
   - Tổng điểm đề là tổng các `\diem`, không bắt buộc bằng 10.
4. Trắc nghiệm: có đúng 4 lựa chọn `A.`, `B.`, `C.`, `D.`, sau đó ghi đáp án đúng bằng `\dapan{X}`
   với X là A, B, C hoặc D.
5. Đúng/Sai: có đúng 4 ý `a)`, `b)`, `c)`, `d)`, sau đó ghi đáp án bằng
   `\dapan{Đ,S,Đ,S}` (4 giá trị, mỗi ý Đúng hoặc Sai).
6. Điền đáp số: ghi đáp án đúng bằng `\shortans{nội_dung_đáp_án}`.
7. Lời giải (không bắt buộc): đặt trong `\loigiai{...}`.
8. Công thức Toán đặt trong `$...$` (trong dòng) hoặc `$$...$$` (xuống dòng).
9. Hình vẽ: dán thẳng khối `\begin{tikzpicture}...\end{tikzpicture}`, không bọc trong `$`.
10. Không cần `\documentclass`, `\usepackage`, `\begin{document}`, `\end{document}`.

MẪU ĐÚNG:

```
\khoi{10}
\mota{Kiểm tra 15 phút chương hàm số}
\thoigian{15}
\tieude{KIỂM TRA 15 PHÚT - HÀM SỐ}

Câu 1. Cho hàm số $y=x^2$. Tập xác định của hàm số là
A. $\mathbb{R}$
B. $(0;+\infty)$
C. $[0;+\infty)$
D. $\varnothing$
\dapan{A}
\diem{1}

Câu 2. Xét tính đúng sai của các mệnh đề sau
a) $2$ là số nguyên tố
b) $1>2$
c) $0$ là số chẵn
d) $3^2=6$
\dapan{Đ,S,Đ,S}
\diem{2}

Câu 3. Tính $\int_0^1 x\,dx$.
\shortans{\frac{1}{2}}
\loigiai{Ta có $\int_0^1 x\,dx=\frac{1}{2}$.}
\diem{1}
```

Bây giờ hãy soạn: **[mô tả đề bạn muốn ở đây]**

---

## Khối lớp, mô tả, thời gian

Đặt các lệnh này ở đầu đề:

```
\khoi{8}
\mota{Ôn tập chương 1 - Đại số}
\thoigian{45}
\tieude{KIỂM TRA 45 PHÚT}
```

- `\khoi{...}`: nhận 6, 7, 8, 9, 10, 11, 12.
- `\mota{...}`: mô tả hiển thị dưới tiêu đề.
- `\thoigian{...}`: số phút; `0` là không giới hạn.
- `\tieude{...}`: không bắt buộc. Nếu bỏ qua, dòng đầu tiên trước `Câu 1.` là tiêu đề.
- Khi bấm **Thay thế toàn bộ đề**, các thông tin này được điền luôn vào form.
  Khi bấm **Thêm vào đề hiện tại**, chỉ câu hỏi được thêm, thông tin đề giữ nguyên.

---

## Các cách ghi đáp án đúng được hỗ trợ

### Trắc nghiệm (multiple_choice)

Cách 1 — dòng đáp án (khuyên dùng, dễ cho AI):

```
Câu 1. ...
A. ...
B. ...
C. ...
D. ...
\dapan{C}
\diem{1}
```

Cách 2 — LaTeX phổ thông:

```
Câu 1. ...
A. ...
B. ...
C. ...
D. ...
Đáp án: C
```

Cách 3 — ex_test `\choice` với `\True`:

```
\begin{ex}
... nội dung ...
\choice{...}{\True ...}{...}{...}
\loigiai{...}
\diem{1}
\end{ex}
```

### Đúng/Sai (true_false)

Cách 1 — dòng 4 giá trị (khuyên dùng):

```
Câu 2. Xét các mệnh đề
a) ...
b) ...
c) ...
d) ...
\dapan{Đ,S,Đ,S}
\diem{2}
```

Các giá trị hợp lệ cho 4 ô: `Đ/S`, `Đúng/Sai`, `T/F`, `1/0`.
Ví dụ: `\dapan{Đúng,Sai,Đúng,Sai}` hoặc `\dapan{1,0,1,0}`.

Cách 2 — ghi ngay sau từng ý:

```
Câu 2. ...
a) ... (Đúng)
b) ... (Sai)
c) ... (Đúng)
d) ... (Sai)
\diem{2}
```

Cách 3 — ex_test `\choiceTF`:

```
\begin{ex}
...
\choiceTF{\True ...}{...}{\False ...}{\True ...}
\diem{2}
\end{ex}
```

### Điền đáp số (short_answer)

Cách 1 — `\shortans` (khuyên dùng):

```
Câu 3. ...
\shortans{4}
\diem{1}
```

Cách 2 — dòng đáp số:

```
Câu 3. ...
Đáp số: 4
```

Cách 3 — `\dapan`:

```
Câu 3. ...
\dapan{4}
```

So khớp đáp số bỏ qua khoảng trắng và không phân biệt hoa/thường.
Ví dụ đáp án `x = 2` nhận `x=2`, `X = 2`.

---

## Điểm từng câu

- Mặc định mỗi câu 1 điểm nếu không có `\diem`.
- `\diem{0.5}`: câu 0,5 điểm.
- `\diem{2}`: câu 2 điểm.
- Tổng điểm đề = tổng tất cả `\diem`, hiển thị trong Ngân hàng bài kiểm tra và khi học sinh làm bài.

Ví dụ đề 4 câu, tổng 10 điểm:

```
Câu 1. ... (trắc nghiệm)
\dapan{B}
\diem{2.5}

Câu 2. ... (đúng/sai)
\dapan{Đ,S,Đ,S}
\diem{2.5}

Câu 3. ... (điền đáp số)
\shortans{12}
\diem{2.5}

Câu 4. ... (trắc nghiệm)
\dapan{D}
\diem{2.5}
```

---

## Hình vẽ và công thức

- Công thức trong dòng: `$x^2+1$`
- Công thức xuống dòng: `$$\frac{a}{b}$$`
- Hình TikZ/PGFPlots dán trực tiếp:

```
Câu 1. Cho hình vẽ
\begin{tikzpicture}
\draw (0,0)--(2,1)--(1,2)--cycle;
\end{tikzpicture}
Tính diện tích tam giác.
\shortans{1}
\diem{1}
```

Hệ thống tự nhận các khối `tikzpicture`, `axis`, `tikzcd`, `circuitikz`, `venndiagram`,
`\chemfig`, `\polylongdiv` và tự vẽ hình. Không cần bọc hình trong `$...$`.

---

## Mẹo để AI ra đúng ngay lần đầu

- Yêu cầu AI **chỉ trả về mã đề**, không thêm lời dẫn.
- Đề nghị AI tự kiểm tra: mỗi câu có đúng một `\dapan`/`\shortans` và một `\diem`.
- Trắc nghiệm phải đủ 4 lựa chọn A–D; đúng/sai phải đủ 4 ý a–d.
- Có thể yêu cầu tổng điểm cụ thể, ví dụ: "tổng điểm toàn đề là 10, chia theo \diem".
