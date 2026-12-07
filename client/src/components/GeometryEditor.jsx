import React, { useEffect, useRef, useState } from 'react';
import {
  W, H, UNIT, SNAP, HIT,
  uid, dist, nextLabel, clipLine, toTikZ, svgMarkup
} from '../lib/geometry-core';

// Trình vẽ hình học phẳng 2D -> xuất TikZ/PNG/SVG để chèn vào bài đăng.

function download(name, blobOrUrl) {
  const a = document.createElement('a');
  a.href = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (typeof blobOrUrl !== 'string') setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function refsPoint(el, id) {
  if (el.type === 'polygon') return el.ids.includes(id);
  if (el.type === 'circle') return el.center === id || el.through === id;
  return el.a === id || el.b === id;
}

export default function GeometryEditor({ open, onClose, onInsert }) {
  const svgRef = useRef(null);
  const dragRef = useRef(null);
  const [state, setState] = useState({ pts: [], els: [] });
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [tool, setTool] = useState('point');
  const [pending, setPending] = useState([]);
  const [hover, setHover] = useState(null);
  const [selected, setSelected] = useState(null); // {kind:'point'|'el', id}
  const [snap, setSnap] = useState(true);
  const [grid, setGrid] = useState(true);

  useEffect(() => {
    if (!open) {
      setState({ pts: [], els: [] });
      setPast([]);
      setFuture([]);
      setPending([]);
      setSelected(null);
      setHover(null);
    }
  }, [open]);

  useEffect(() => {
    setPending([]);
  }, [tool]);

  if (!open) return null;

  const commit = (next) => {
    setPast((p) => [...p.slice(-49), state]);
    setFuture([]);
    setState(next);
  };

  const pos = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    const scale = rect.width / W;
    return { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale };
  };

  const ensurePoint = (s, x, y) => {
    const near = s.pts.find((p) => dist(p, { x, y }) < HIT);
    if (near) return { s, id: near.id };
    const px = snap ? Math.round(x / SNAP) * SNAP : x;
    const py = snap ? Math.round(y / SNAP) * SNAP : y;
    const pt = { id: uid(), x: px, y: py, label: nextLabel(s.pts) };
    return { s: { ...s, pts: [...s.pts, pt] }, id: pt.id };
  };

  const addEl = (s, el) => ({ ...s, els: [...s.els, { id: uid(), ...el }] });

  const onBackgroundDown = (e) => {
    if (e.button !== 0) return;
    const { x, y } = pos(e);
    if (tool === 'select') {
      setSelected(null);
      return;
    }
    const { s: s1, id } = ensurePoint(state, x, y);
    if (tool === 'point') {
      commit(s1);
      return;
    }
    if (tool === 'midpoint') {
      if (pending.length === 0) {
        commit(s1);
        setPending([id]);
      } else {
        if (id === pending[0]) return;
        const a = state.pts.find((p) => p.id === pending[0]);
        const b = s1.pts.find((p) => p.id === id);
        const mid = { id: uid(), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, label: nextLabel(s1.pts) };
        commit({ pts: [...s1.pts, mid], els: s1.els });
        setPending([]);
      }
      return;
    }
    if (tool === 'polygon') {
      if (pending.length >= 3 && id === pending[0]) {
        commit(addEl(s1, { type: 'polygon', ids: pending }));
        setPending([]);
      } else if (!pending.includes(id)) {
        commit(s1);
        setPending((p) => [...p, id]);
      }
      return;
    }
    // segment / line / circle: 2 lần click
    if (pending.length === 0) {
      commit(s1);
      setPending([id]);
      return;
    }
    const a = pending[0];
    if (a === id) return;
    let el;
    if (tool === 'segment') el = { type: 'segment', a, b: id };
    else if (tool === 'line') el = { type: 'line', a, b: id };
    else el = { type: 'circle', center: a, through: id };
    commit(addEl(s1, el));
    setPending([]);
  };

  const onPointDown = (e, id) => {
    if (tool !== 'select') return; // để sự kiện nổi lên xử lý như click nền
    e.stopPropagation();
    setSelected({ kind: 'point', id });
    dragRef.current = { id, start: state };
  };

  const onElDown = (e, id) => {
    if (tool !== 'select') return;
    e.stopPropagation();
    setSelected({ kind: 'el', id });
  };

  const onMove = (e) => {
    const { x, y } = pos(e);
    if (dragRef.current) {
      const { id } = dragRef.current;
      setState((s) => ({
        ...s,
        pts: s.pts.map((p) => (p.id === id ? { ...p, x, y } : p))
      }));
      return;
    }
    setHover({ x, y });
  };

  const onUp = () => {
    if (dragRef.current) {
      // Ghi 1 mốc lịch sử cho cả thao tác kéo.
      setPast((p) => [...p.slice(-49), dragRef.current.start]);
      setFuture([]);
      dragRef.current = null;
    }
  };

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [state, ...f]);
    setState(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    setPending([]);
  };

  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, state]);
    setState(future[0]);
    setFuture((f) => f.slice(1));
    setPending([]);
  };

  const removeSelected = () => {
    if (!selected) return;
    if (selected.kind === 'el') {
      commit({ ...state, els: state.els.filter((el) => el.id !== selected.id) });
    } else {
      commit({
        pts: state.pts.filter((p) => p.id !== selected.id),
        els: state.els.filter((el) => !refsPoint(el, selected.id))
      });
    }
    setSelected(null);
  };

  const insert = () => {
    onInsert(toTikZ(state.pts, state.els));
    onClose();
  };

  const exportSvg = () => download('hinh-ve.svg', new Blob([svgMarkup(state.pts, state.els)], { type: 'image/svg+xml' }));
  const exportPng = () => {
    const svg = svgMarkup(state.pts, state.els);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = W * 2;
      canvas.height = H * 2;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => blob && download('hinh-ve.png', blob), 'image/png');
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  const byId = Object.fromEntries(state.pts.map((p) => [p.id, p]));
  const pendingColor = '#6366f1';
  const tools = [
    ['select', 'Chọn/Kéo'],
    ['point', 'Điểm'],
    ['segment', 'Đoạn thẳng'],
    ['line', 'Đường thẳng'],
    ['circle', 'Đường tròn'],
    ['polygon', 'Đa giác'],
    ['midpoint', 'Trung điểm']
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
      <div className="w-full max-w-5xl max-h-[95vh] overflow-auto rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-slate-800 dark:text-slate-100">📐 Vẽ hình học phẳng</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-rose-600 font-bold px-2">✕</button>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {tools.map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTool(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  tool === id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-slate-300 dark:bg-slate-700" />
            <button onClick={undo} disabled={!past.length} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 disabled:opacity-40">↶ Undo</button>
            <button onClick={redo} disabled={!future.length} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 disabled:opacity-40">↷ Redo</button>
            <button onClick={removeSelected} disabled={!selected} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 disabled:opacity-40">Xóa</button>
            <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Bắt lưới
            </label>
            <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> Lưới
            </label>
          </div>

          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto rounded-xl bg-white border border-slate-300 dark:border-slate-600 touch-none cursor-crosshair"
            onMouseDown={onBackgroundDown}
            onMouseMove={onMove}
            onMouseUp={onUp}
            onMouseLeave={() => setHover(null)}
          >
            {grid && (
              <g stroke="#e2e8f0" strokeWidth="1">
                {Array.from({ length: W / UNIT + 1 }, (_, i) => (
                  <line key={`v${i}`} x1={i * UNIT} y1={0} x2={i * UNIT} y2={H} />
                ))}
                {Array.from({ length: H / UNIT + 1 }, (_, i) => (
                  <line key={`h${i}`} x1={0} y1={i * UNIT} x2={W} y2={i * UNIT} />
                ))}
              </g>
            )}

            {state.els.map((el) => {
              const isSel = selected?.kind === 'el' && selected.id === el.id;
              const stroke = isSel ? '#6366f1' : '#1e293b';
              const common = { stroke, strokeWidth: isSel ? 4 : 2.5, fill: 'none', onMouseDown: (e) => onElDown(e, el.id), className: 'cursor-pointer' };
              if (el.type === 'segment') {
                const a = byId[el.a], b = byId[el.b];
                return <line key={el.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...common} />;
              }
              if (el.type === 'line') {
                const seg = clipLine(byId[el.a], byId[el.b]);
                return seg ? <line key={el.id} x1={seg[0].x} y1={seg[0].y} x2={seg[1].x} y2={seg[1].y} {...common} /> : null;
              }
              if (el.type === 'circle') {
                const c = byId[el.center];
                return <circle key={el.id} cx={c.x} cy={c.y} r={dist(c, byId[el.through])} {...common} />;
              }
              return (
                <polygon
                  key={el.id}
                  points={el.ids.map((id) => `${byId[id].x},${byId[id].y}`).join(' ')}
                  {...common}
                />
              );
            })}

            {/* Xem trước nét đang dựng */}
            {pending.length > 0 && pending[0] && hover && (
              <line
                x1={byId[pending[pending.length - 1]].x}
                y1={byId[pending[pending.length - 1]].y}
                x2={hover.x}
                y2={hover.y}
                stroke={pendingColor}
                strokeWidth="2"
                strokeDasharray="6 5"
                pointerEvents="none"
              />
            )}

            {state.pts.map((p) => {
              const isSel = selected?.kind === 'point' && selected.id === p.id;
              return (
                <g key={p.id} onMouseDown={(e) => onPointDown(e, p.id)} className={tool === 'select' ? 'cursor-move' : 'cursor-crosshair'}>
                  <circle cx={p.x} cy={p.y} r={isSel ? 7 : 5} fill={isSel ? '#6366f1' : '#1e293b'} />
                  <text x={p.x} y={p.y + 20} textAnchor="middle" fontSize="18" fontStyle="italic" fill={isSel ? '#6366f1' : '#1e293b'} pointerEvents="none">
                    {p.label}
                  </text>
                </g>
              );
            })}
          </svg>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {tool === 'polygon'
              ? 'Đa giác: click các đỉnh, click lại đỉnh đầu để đóng.'
              : tool === 'select'
              ? 'Chọn công cụ Chọn/Kéo rồi kéo các điểm để chỉnh hình.'
              : 'Click lên khung để vẽ. Bật "Bắt lưới" để toạ độ tròn 0.5 đơn vị.'}
            {pending.length > 0 && tool !== 'polygon' ? ' Đang chờ điểm thứ 2…' : ''}
          </p>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <button onClick={insert} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold">Chèn vào bài</button>
            <button onClick={exportPng} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold">Tải PNG</button>
            <button onClick={exportSvg} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold">Tải SVG</button>
            <button onClick={() => onInsert(toTikZ(state.pts, state.els))} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold">Chèn mã TikZ</button>
          </div>
        </div>
      </div>
    </div>
  );
}
