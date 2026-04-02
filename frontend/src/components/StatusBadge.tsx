const config: Record<string, { bg: string; dot: string; label: string }> = {
  PENDING: { bg: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500', label: 'Chưa đóng' },
  PAID: { bg: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500', label: 'Đã đóng' },
  CONFIRMED: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', label: 'Đã xác nhận' },
  REJECTED: { bg: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500', label: 'Bị từ chối' },
};

export default function StatusBadge({ status }: { status: string }) {
  const c = config[status];
  return (
    <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${c?.bg ?? 'bg-slate-50 text-slate-600 border-slate-200'}`}>
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${c?.dot ?? 'bg-slate-400'}`} />
      {c?.label ?? status}
    </span>
  );
}
