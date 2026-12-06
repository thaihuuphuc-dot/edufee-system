const test = require('node:test');
const assert = require('node:assert');
const { buildTuitionMonths } = require('./tuition');

test('buildTuitionMonths gộp tháng hiện tại với lịch sử, mới nhất trước', () => {
  const result = buildTuitionMonths({
    month: '11/2026',
    monthlyFee: 400000,
    status: 'UNPAID',
    paymentHistory: [
      { month: '10/2026', monthlyFee: 350000, status: 'PAID' },
      { month: '11/2026', monthlyFee: 999, status: 'PAID' }
    ]
  });

  assert.deepStrictEqual(result.map(r => r.month), ['11/2026', '10/2026']);
  assert.strictEqual(result[0].status, 'UNPAID'); // tháng hiện tại thắng bản ghi lịch sử trùng
  assert.strictEqual(result[0].amount, 400000);
  assert.strictEqual(result[0].current, true);
  assert.strictEqual(result[1].status, 'PAID');
  assert.strictEqual(result[1].amount, 350000);
});

test('buildTuitionMonths đọc được amount của bản ghi cũ', () => {
  const result = buildTuitionMonths({
    month: '09/2026',
    monthlyFee: 100,
    status: 'PAID',
    paymentHistory: [{ month: '08/2026', amount: 250000, status: 'UNPAID' }]
  });

  assert.strictEqual(result[1].amount, 250000);
  assert.strictEqual(result[1].status, 'UNPAID');
});

test('buildTuitionMonths sắp xếp đúng qua năm mới', () => {
  const result = buildTuitionMonths({
    month: '01/2027',
    monthlyFee: 100,
    status: 'UNPAID',
    paymentHistory: [{ month: '12/2026', monthlyFee: 100, status: 'PAID' }]
  });

  assert.deepStrictEqual(result.map(r => r.month), ['01/2027', '12/2026']);
});
