import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTuitionMatrix, formatMonth, monthIndexOf } from './tuition-months.js';

test('điền đủ tháng liên tiếp và đánh dấu tháng thiếu', () => {
  const { months, rows } = buildTuitionMatrix([
    {
      name: 'An',
      month: '12/2026',
      monthlyFee: 300000,
      status: 'UNPAID',
      tuitionMonths: [
        { month: '12/2026', amount: 300000, status: 'UNPAID', current: true },
        { month: '10/2026', amount: 300000, status: 'PAID' }
      ]
    }
  ]);

  assert.deepStrictEqual(months.map(formatMonth), ['10/2026', '11/2026', '12/2026']);
  assert.strictEqual(rows[0].missingCount, 1);
  assert.strictEqual(rows[0].cells[1].missing, true);
  assert.strictEqual(rows[0].cells[0].record.status, 'PAID');
  assert.strictEqual(rows[0].cells[2].record.status, 'UNPAID');
});

test('học sinh mới không bị tính thiếu các tháng trước khi vào học', () => {
  const { months, rows } = buildTuitionMatrix([
    {
      name: 'Bình',
      month: '12/2026',
      monthlyFee: 300000,
      status: 'UNPAID',
      tuitionMonths: [{ month: '12/2026', amount: 300000, status: 'UNPAID', current: true }]
    },
    {
      name: 'An',
      month: '12/2026',
      monthlyFee: 300000,
      status: 'UNPAID',
      tuitionMonths: [
        { month: '12/2026', amount: 300000, status: 'UNPAID', current: true },
        { month: '09/2026', amount: 300000, status: 'PAID' }
      ]
    }
  ]);

  assert.deepStrictEqual(months.map(formatMonth), ['09/2026', '10/2026', '11/2026', '12/2026']);
  assert.strictEqual(rows[0].missingCount, 0);
  assert.strictEqual(rows[1].missingCount, 2);
  // Cột trước tháng đầu tiên của học sinh mới là trống, không phải thiếu.
  assert.equal(rows[0].cells[0].record, null);
  assert.strictEqual(rows[0].cells[0].missing, false);
});

test('dùng tháng hiện tại khi chưa có tuitionMonths', () => {
  const { months, rows } = buildTuitionMatrix([
    { name: 'Chi', month: '11/2026', monthlyFee: 250000, status: 'PAID' }
  ]);

  assert.deepStrictEqual(months.map(formatMonth), ['11/2026']);
  assert.strictEqual(rows[0].cells[0].record.amount, 250000);
  assert.strictEqual(rows[0].missingCount, 0);
});

test('monthIndexOf và formatMonth xử lý qua năm mới', () => {
  assert.strictEqual(monthIndexOf('01/2027'), monthIndexOf('12/2026') + 1);
  assert.strictEqual(formatMonth(monthIndexOf('01/2027')), '01/2027');
  assert.strictEqual(monthIndexOf('13/2026'), null);
  assert.strictEqual(monthIndexOf(''), null);
});
