const monthSortValue = (month) => {
  const [m, y] = String(month || '').split('/');
  return (Number(y) || 0) * 100 + (Number(m) || 0);
};

// Gộp tháng hiện tại và paymentHistory thành danh sách học phí theo tháng.
function buildTuitionMonths(student) {
  const months = new Map();
  (student.paymentHistory || []).forEach(p => {
    if (!p || !p.month) return;
    months.set(p.month, {
      month: p.month,
      amount: Number(p.monthlyFee ?? p.amount) || 0,
      status: p.status === 'PAID' ? 'PAID' : 'UNPAID',
      archivedAt: p.archivedAt || null
    });
  });

  const currentMonth = student.month || '10/2026';
  months.set(currentMonth, {
    month: currentMonth,
    amount: Number(student.monthlyFee) || 0,
    status: student.status === 'PAID' ? 'PAID' : 'UNPAID',
    current: true
  });

  return [...months.values()].sort((a, b) => monthSortValue(b.month) - monthSortValue(a.month));
}

module.exports = { buildTuitionMonths };
