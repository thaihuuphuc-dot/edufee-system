// Mẫu hình: TikZ core/pgfplots luôn chạy; tkz-euclide, fillbetween, tiếng Việt cần TeX Live/MiKTeX trên server.
export const FIGURE_TEMPLATES = [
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
