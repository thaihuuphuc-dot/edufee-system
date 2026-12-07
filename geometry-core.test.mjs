import test from 'node:test';
import assert from 'node:assert/strict';
import { clipLine, nextLabel, toTikZ, W, H, UNIT } from './client/src/lib/geometry-core.js';

test('clipLine cắt đường ngang theo đúng khung', () => {
  const seg = clipLine({ x: -10, y: H / 2 }, { x: W + 10, y: H / 2 });
  assert.ok(seg);
  assert.equal(seg[0].x, 0);
  assert.equal(seg[1].x, W);
  assert.equal(seg[0].y, H / 2);
});

test('clipLine trả null khi hai điểm trùng nhau', () => {
  assert.equal(clipLine({ x: 5, y: 5 }, { x: 5, y: 5 }), null);
});

test('nextLabel bỏ qua nhãn đã dùng', () => {
  assert.equal(nextLabel([]), 'A');
  assert.equal(nextLabel([{ label: 'A' }, { label: 'B' }]), 'C');
});

test('toTikZ xuất toạ độ, đa giác và bán kính đúng', () => {
  const pts = [
    { id: 'a', x: 0, y: H, label: 'A' },
    { id: 'b', x: 2 * UNIT, y: H, label: 'B' },
    { id: 'c', x: UNIT, y: H - 2 * UNIT, label: 'C' },
    { id: 'o', x: 0, y: 0, label: 'O' },
    { id: 't', x: UNIT, y: 0, label: 'D' }
  ];
  const els = [
    { id: 'e1', type: 'polygon', ids: ['a', 'b', 'c'] },
    { id: 'e2', type: 'circle', center: 'o', through: 't' }
  ];
  const out = toTikZ(pts, els);
  assert.match(out, /\\coordinate \(A\) at \(0,0\);/);
  assert.match(out, /\\coordinate \(C\) at \(1,2\);/);
  assert.match(out, /\\draw\[thick\] \(A\)--\(B\)--\(C\)--cycle;/);
  assert.match(out, /\\draw\[thick\] \(O\) circle \(1\);/);
  assert.ok(out.startsWith('\\begin{tikzpicture}'));
  assert.ok(out.endsWith('\\end{tikzpicture}'));
});
