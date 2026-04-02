export function vnd(amount: number): string {
  return amount.toLocaleString('vi-VN') + ' ₫';
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-');
  return `Tháng ${Number(m)}/${y}`;
}
