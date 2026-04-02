import { useEffect, useState, useMemo } from 'react';
import api from '../lib/api';
import { useStore } from '../lib/store';
import type { Room, Bill, Payment } from '../lib/types';
import { vnd, monthLabel } from '../lib/format';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { toast } from 'sonner';
import { HiPlus, HiEye, HiCheckCircle } from 'react-icons/hi';

export default function Bills() {
  const { electricityPrice, waterPrice, setElectricityPrice, setWaterPrice } = useStore();
  const [bills, setBills] = useState<Bill[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterMonth, setFilterMonth] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ room_id: '', month: '', electricity_old: '', electricity_new: '', water: '' });

  // Payment modal
  const [paymentModal, setPaymentModal] = useState<{ billId: number; payments: Payment[] } | null>(null);

  const load = async () => {
    try {
      const [b, r, s] = await Promise.all([api.get('/bills/all'), api.get('/rooms'), api.get('/settings')]);
      setBills(b.data);
      setRooms(r.data);
      // Sync prices from server settings
      if (s.data) {
        setElectricityPrice(s.data.electricity_price);
        setWaterPrice(s.data.water_price);
      }
    } catch {
      toast.error('Không thể tải hóa đơn');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Realtime total calculation
  const previewTotal = useMemo(() => {
    const room = rooms.find((r) => r.id === Number(form.room_id));
    if (!room) return null;
    const eOld = Number(form.electricity_old) || 0;
    const eNew = Number(form.electricity_new) || 0;
    const w = Number(form.water) || 0;
    const usage = Math.max(0, eNew - eOld);
    return room.price + usage * electricityPrice + w * waterPrice;
  }, [form, rooms, electricityPrice, waterPrice]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/bills', {
        room_id: Number(form.room_id),
        month: form.month,
        electricity_old: Number(form.electricity_old),
        electricity_new: Number(form.electricity_new),
        water: Number(form.water),
      });
      toast.success('Đã tạo hóa đơn');
      setShowCreate(false);
      setForm({ room_id: '', month: '', electricity_old: '', electricity_new: '', water: '' });
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Thất bại');
    }
  };

  const viewPayments = async (billId: number) => {
    try {
      const { data } = await api.get(`/payments/bill/${billId}`);
      setPaymentModal({ billId, payments: data });
    } catch {
      toast.error('Không thể tải thanh toán');
    }
  };

  const confirmPayment = async (paymentId: number) => {
    try {
      await api.put(`/payments/${paymentId}/confirm`);
      toast.success('Đã xác nhận thanh toán');
      if (paymentModal) viewPayments(paymentModal.billId);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Thất bại');
    }
  };

  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const rejectPayment = async () => {
    if (!rejectId) return;
    try {
      await api.put(`/payments/${rejectId}/reject`, { note: rejectNote || 'Chủ trọ chưa nhận được tiền. Vui lòng cung cấp ảnh chuyển khoản.' });
      toast.success('Đã từ chối — thông báo cho khách thuê');
      setRejectId(null);
      setRejectNote('');
      if (paymentModal) viewPayments(paymentModal.billId);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Thất bại');
    }
  };

  const filtered = useMemo(() => {
    return bills.filter((b) => {
      if (filterMonth && b.month !== filterMonth) return false;
      if (filterStatus && b.status !== filterStatus) return false;
      return true;
    });
  }, [bills, filterMonth, filterStatus]);

  const uniqueMonths = [...new Set(bills.map((b) => b.month))].sort().reverse();
  const currentMonth = new Date().toISOString().slice(0, 7);

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-400">Đang tải...</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Hóa Đơn</h1>
        <button onClick={() => { setShowCreate(true); setForm({ ...form, month: currentMonth }); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-colors">
          <HiPlus size={18} /> Tạo Hóa Đơn
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
          <option value="">Tất cả tháng</option>
          {uniqueMonths.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
          <option value="">Tất cả trạng thái</option>
          <option value="PENDING">Chưa đóng</option>
          <option value="PAID">Đã đóng</option>
          <option value="CONFIRMED">Đã xác nhận</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-3">Phòng</th>
                <th className="text-left px-4 py-3">Tháng</th>
                <th className="text-right px-4 py-3">Tiền phòng</th>
                <th className="text-right px-4 py-3">Điện</th>
                <th className="text-right px-4 py-3">Nước</th>
                <th className="text-right px-4 py-3">Tổng</th>
                <th className="text-center px-4 py-3">Trạng thái</th>
                <th className="text-center px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((bill) => {
                const room = rooms.find((r) => r.id === bill.room_id);
                const usage = bill.electricity_new - bill.electricity_old;
                return (
                  <tr key={bill.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{bill.room_name}</td>
                    <td className="px-4 py-3 text-slate-600">{monthLabel(bill.month)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{room ? vnd(room.price) : '—'}</td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      <span className="text-xs text-slate-400">{bill.electricity_old}→{bill.electricity_new}</span>
                      <br />{usage} kWh
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">{bill.water} m³</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">{vnd(bill.total)}</td>
                    <td className="px-4 py-3 text-center"><StatusBadge status={bill.status} /></td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => viewPayments(bill.id)} className="p-1.5 text-slate-400 hover:text-blue-600" title="Xem thanh toán">
                        <HiEye size={18} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-400">Không có hóa đơn nào.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Bill Modal */}
      <Modal title="Tạo Hóa Đơn Mới" open={showCreate} onClose={() => setShowCreate(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Phòng</label>
            <select required value={form.room_id} onChange={(e) => setForm({ ...form, room_id: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Chọn phòng</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name} — {vnd(r.price)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tháng</label>
            <input required type="month" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Số điện cũ</label>
              <input required type="number" min="0" value={form.electricity_old} onChange={(e) => setForm({ ...form, electricity_old: e.target.value })}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Số điện mới</label>
              <input required type="number" min="0" value={form.electricity_new} onChange={(e) => setForm({ ...form, electricity_new: e.target.value })}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nước (số khối)</label>
            <input required type="number" min="0" value={form.water} onChange={(e) => setForm({ ...form, water: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>

          {/* Realtime preview */}
          {previewTotal !== null && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-1 text-sm">
              <p className="text-blue-800 font-medium">Tạm tính:</p>
              <div className="flex justify-between text-blue-700">
                <span>Tiền phòng</span>
                <span>{vnd(rooms.find((r) => r.id === Number(form.room_id))?.price ?? 0)}</span>
              </div>
              <div className="flex justify-between text-blue-700">
                <span>Tiền điện ({Math.max(0, Number(form.electricity_new) - Number(form.electricity_old))} kWh × {vnd(electricityPrice)})</span>
                <span>{vnd(Math.max(0, Number(form.electricity_new) - Number(form.electricity_old)) * electricityPrice)}</span>
              </div>
              <div className="flex justify-between text-blue-700">
                <span>Tiền nước ({form.water || 0} × {vnd(waterPrice)})</span>
                <span>{vnd((Number(form.water) || 0) * waterPrice)}</span>
              </div>
              <hr className="border-blue-200" />
              <div className="flex justify-between text-blue-900 font-bold text-base">
                <span>Tổng cộng</span>
                <span>{vnd(previewTotal)}</span>
              </div>
            </div>
          )}

          <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl text-sm transition-colors">
            Tạo hóa đơn
          </button>
        </form>
      </Modal>

      {/* Payment Modal */}
      <Modal title="Kiểm tra thanh toán" open={!!paymentModal} onClose={() => { setPaymentModal(null); setRejectId(null); setRejectNote(''); }} wide>
        {paymentModal && (
          paymentModal.payments.length === 0 ? (
            <p className="text-slate-400 text-sm py-4 text-center">Chưa có thanh toán nào.</p>
          ) : (
            <div className="space-y-4">
              {paymentModal.payments.map((p) => (
                <div key={p.id} className={`rounded-2xl border overflow-hidden ${
                  p.status === 'CONFIRMED' ? 'border-green-200 bg-green-50' :
                  p.status === 'REJECTED' ? 'border-red-200 bg-red-50' :
                  'border-amber-200 bg-amber-50'
                }`}>
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-semibold text-slate-900">{p.user_name}</p>
                        <p className="text-xs text-slate-500">{p.created_at ? new Date(p.created_at).toLocaleString('vi-VN') : ''}</p>
                      </div>
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        p.status === 'CONFIRMED' ? 'bg-green-100 text-green-700' :
                        p.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {p.status === 'CONFIRMED' ? 'Đã xác nhận' : p.status === 'REJECTED' ? 'Đã từ chối' : 'Chờ xác nhận'}
                      </span>
                    </div>

                    {/* Proof image */}
                    {p.proof_image && (
                      <div className="mt-3 bg-white rounded-xl border border-slate-200 p-3">
                        <p className="text-xs font-semibold text-slate-500 mb-2">Ảnh chuyển khoản:</p>
                        <img src={p.proof_image} alt="Proof" className="max-w-full max-h-64 rounded-lg object-contain"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden'); }} />
                        <a href={p.proof_image} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline break-all mt-1 block">
                          {p.proof_image}
                        </a>
                      </div>
                    )}
                    {!p.proof_image && p.status === 'PENDING' && (
                      <p className="mt-2 text-xs text-amber-700 italic">Khách không cung cấp ảnh chuyển khoản</p>
                    )}

                    {/* Rejected note */}
                    {p.status === 'REJECTED' && p.note && (
                      <div className="mt-2 bg-red-100 rounded-lg p-2.5 text-xs text-red-800">
                        <span className="font-semibold">Lý do từ chối:</span> {p.note}
                      </div>
                    )}

                    {/* Action buttons for PENDING payments */}
                    {p.status === 'PENDING' && rejectId !== p.id && (
                      <div className="mt-3 flex gap-2">
                        <button onClick={() => confirmPayment(p.id)}
                          className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm rounded-xl font-semibold transition-colors">
                          <HiCheckCircle size={16} /> Xác nhận đã nhận tiền
                        </button>
                        <button onClick={() => setRejectId(p.id)}
                          className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm rounded-xl font-semibold transition-colors">
                          <HiEye size={16} /> Chưa nhận được
                        </button>
                      </div>
                    )}

                    {/* Reject form */}
                    {p.status === 'PENDING' && rejectId === p.id && (
                      <div className="mt-3 bg-white rounded-xl border border-red-200 p-3 space-y-3">
                        <p className="text-sm font-semibold text-red-800">Từ chối thanh toán</p>
                        <textarea
                          value={rejectNote}
                          onChange={(e) => setRejectNote(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                          rows={2}
                          placeholder="Lý do: VD: Chưa nhận được tiền, vui lòng gửi ảnh chuyển khoản..."
                        />
                        <div className="flex gap-2">
                          <button onClick={rejectPayment}
                            className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded-xl font-semibold transition-colors">
                            Gửi từ chối
                          </button>
                          <button onClick={() => { setRejectId(null); setRejectNote(''); }}
                            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm rounded-xl font-medium transition-colors">
                            Hủy
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
