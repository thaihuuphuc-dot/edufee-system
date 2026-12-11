// Bảng học phí nhiều tháng: điền đủ các tháng liên tiếp và đánh dấu tháng còn thiếu.

export const monthIndexOf = (month) => {
  const [m, y] = String(month ?? '').trim().split('/').map(Number);
  if (!Number.isInteger(m) || !Number.isInteger(y) || m < 1 || m > 12 || y < 1) return null;
  return y * 12 + (m - 1);
};

export const formatMonth = (index) => `${String((index % 12) + 1).padStart(2, '0')}/${Math.floor(index / 12)}`;

const recordsOf = (student) => {
  if (Array.isArray(student.tuitionMonths) && student.tuitionMonths.length) return student.tuitionMonths;
  return [{ month: student.month, amount: student.monthlyFee, status: student.status, current: true }];
};

export function buildTuitionMatrix(students = []) {
  const parsed = students.map((student) => {
    const byIndex = new Map();
    recordsOf(student).forEach((record) => {
      const index = monthIndexOf(record?.month);
      if (index !== null && !byIndex.has(index)) byIndex.set(index, record);
    });
    return { student, byIndex, currentIndex: monthIndexOf(student.month), own: [...byIndex.keys()] };
  });

  const all = parsed.flatMap(({ own }) => own);
  if (all.length === 0) return { months: [], rows: [] };

  const min = Math.min(...all);
  const max = Math.max(...all);
  const months = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  const rows = parsed.map(({ student, byIndex, currentIndex, own }) => {
    // Chỉ tính thiếu từ tháng đầu tiên có ghi nhận tới tháng hiện tại của học sinh.
    const first = own.length ? Math.min(...own) : null;
    const current = currentIndex ?? (own.length ? Math.max(...own) : null);
    const cells = months.map((index) => {
      const record = byIndex.get(index) || null;
      return {
        month: formatMonth(index),
        index,
        record,
        missing: !record && first !== null && current !== null && index >= first && index <= current
      };
    });
    return { student, cells, missingCount: cells.filter((cell) => cell.missing).length };
  });

  return { months, rows };
}
