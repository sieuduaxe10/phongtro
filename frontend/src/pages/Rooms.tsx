import { useEffect, useState, useMemo } from 'react';
import api from '../lib/api';
import type { Room, Tenant, Bill } from '../lib/types';
import { vnd, monthLabel } from '../lib/format';
import { useStore } from '../lib/store';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { toast } from 'sonner';
import { HiPlus, HiPencil, HiTrash, HiUsers, HiArrowLeft, HiChartBar } from 'react-icons/hi';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';

export default function Rooms() {
  const { electricityPrice, waterPrice } = useStore();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenantMap, setTenantMap] = useState<Record<number, Tenant[]>>({});
  const [allBills, setAllBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [form, setForm] = useState({ name: '', price: '' });
  const [detailRoom, setDetailRoom] = useState<Room | null>(null);

  const load = async () => {
    try {
      const [roomsRes, billsRes] = await Promise.all([
        api.get('/rooms'),
        api.get('/bills/all'),
      ]);
      setRooms(roomsRes.data);
      setAllBills(billsRes.data);

      const results = await Promise.all(
        roomsRes.data.map((r: Room) => api.get(`/tenants/room/${r.id}`).then((res) => ({ roomId: r.id, tenants: res.data })))
      );
      const map: Record<number, Tenant[]> = {};
      results.forEach(({ roomId, tenants }) => { map[roomId] = tenants; });
      setTenantMap(map);
    } catch {
      toast.error('Không thể tải danh sách phòng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm({ name: '', price: '' }); setShowForm(true); };
  const openEdit = (room: Room) => { setEditing(room); setForm({ name: room.name, price: String(room.price) }); setShowForm(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { name: form.name, price: Number(form.price) };
      if (editing) {
        await api.put(`/rooms/${editing.id}`, payload);
        toast.success(`Đã cập nhật ${form.name}: ${Number(form.price).toLocaleString('vi-VN')} ₫/tháng`);
        // Update detailRoom if viewing this room's detail
        if (detailRoom && detailRoom.id === editing.id) {
          setDetailRoom({ ...detailRoom, name: form.name, price: Number(form.price) });
        }
      } else {
        await api.post('/rooms', payload);
        toast.success('Đã thêm phòng mới');
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err: any) { toast.error(err.response?.data?.error || 'Thất bại'); }
  };

  const handleDelete = async (room: Room) => {
    if (!confirm(`Xóa phòng "${room.name}"?`)) return;
    try { await api.delete(`/rooms/${room.id}`); toast.success('Đã xóa phòng'); load(); }
    catch (err: any) { toast.error(err.response?.data?.error || 'Không thể xóa'); }
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Đang tải...</div>;

  // ==================== ROOM DETAIL VIEW ====================
  if (detailRoom) {
    return <RoomDetail
      room={detailRoom}
      tenants={tenantMap[detailRoom.id] || []}
      bills={allBills.filter((b) => b.room_id === detailRoom.id)}
      electricityPrice={electricityPrice}
      waterPrice={waterPrice}
      onBack={() => setDetailRoom(null)}
      onEdit={() => { openEdit(detailRoom); }}
    />;
  }

  // ==================== ROOM LIST VIEW ====================
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Quản Lý Phòng</h1>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-colors">
          <HiPlus size={18} /> Thêm Phòng
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {rooms.map((room) => {
          const roomTenants = tenantMap[room.id] || [];
          const roomBills = allBills.filter((b) => b.room_id === room.id);
          const isOccupied = roomTenants.length > 0;
          const totalRevenue = roomBills.filter((b) => b.status === 'CONFIRMED' || b.status === 'PAID').reduce((s, b) => s + b.total, 0);
          const pendingCount = roomBills.filter((b) => b.status === 'PENDING').length;

          return (
            <div key={room.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">{room.name}</h3>
                    <p className="text-blue-600 font-bold mt-1">{vnd(room.price)}<span className="text-slate-400 text-xs font-normal">/tháng</span></p>
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${isOccupied ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                    {isOccupied ? 'Đang thuê' : 'Trống'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs mt-3">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <HiUsers size={14} />
                    <span>{roomTenants.length} người</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <HiChartBar size={14} />
                    <span>{roomBills.length} hóa đơn</span>
                  </div>
                </div>

                {/* Mini revenue info */}
                {roomBills.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Doanh thu:</span>
                    <span className="font-medium text-emerald-600">{vnd(totalRevenue)}</span>
                  </div>
                )}
                {pendingCount > 0 && (
                  <div className="flex items-center justify-between text-xs mt-1">
                    <span className="text-slate-500">Chưa đóng:</span>
                    <span className="font-medium text-yellow-600">{pendingCount} hóa đơn</span>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 px-4 py-3 flex items-center justify-between bg-slate-50 gap-2">
                <button onClick={() => setDetailRoom(room)} className="text-sm text-blue-600 hover:text-blue-800 font-medium">
                  Chi tiết
                </button>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => openEdit(room)} className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-yellow-50 hover:text-yellow-700 hover:border-yellow-300 transition-colors flex items-center gap-1">
                    <HiPencil size={13} /> Sửa giá
                  </button>
                  <button onClick={() => handleDelete(room)} className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:text-red-700 hover:border-red-300 transition-colors flex items-center gap-1">
                    <HiTrash size={13} /> Xóa
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {rooms.length === 0 && (
          <div className="col-span-full text-center py-16 text-slate-400">
            Chưa có phòng nào. Bấm "Thêm Phòng" để bắt đầu.
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal title={editing ? 'Sửa Phòng' : 'Thêm Phòng'} open={showForm} onClose={() => setShowForm(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tên phòng</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Phòng 101" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Giá thuê (VNĐ/tháng)</label>
            <input required type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="3000000" />
          </div>
          <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl text-sm transition-colors">
            {editing ? 'Cập nhật' : 'Thêm phòng'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

// ==================== ROOM DETAIL COMPONENT ====================
function RoomDetail({ room, tenants, bills, electricityPrice, waterPrice, onBack, onEdit }: {
  room: Room;
  tenants: Tenant[];
  bills: Bill[];
  electricityPrice: number;
  waterPrice: number;
  onBack: () => void;
  onEdit: () => void;
}) {
  const sortedBills = useMemo(() => [...bills].sort((a, b) => b.month.localeCompare(a.month)), [bills]);
  const confirmed = bills.filter((b) => b.status === 'CONFIRMED' || b.status === 'PAID');
  const totalRevenue = confirmed.reduce((s, b) => s + b.total, 0);
  const pendingAmount = bills.filter((b) => b.status === 'PENDING').reduce((s, b) => s + b.total, 0);

  // Monthly chart data
  const chartData = useMemo(() => {
    return [...bills]
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-12)
      .map((b) => {
        const usage = b.electricity_new - b.electricity_old;
        return {
          month: monthLabel(b.month),
          total: b.total,
          rent: b.total - usage * electricityPrice - b.water * waterPrice,
          electricity: usage * electricityPrice,
          water: b.water * waterPrice,
          elUsage: usage,
          waterUsage: b.water,
        };
      });
  }, [bills, electricityPrice, waterPrice]);

  // Electricity usage trend
  const elTrend = useMemo(() =>
    [...bills].sort((a, b) => a.month.localeCompare(b.month)).slice(-12).map((b) => ({
      month: monthLabel(b.month),
      kWh: b.electricity_new - b.electricity_old,
      water: b.water,
    })),
    [bills]
  );

  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-4 transition-colors">
        <HiArrowLeft size={16} /> Quay lại danh sách
      </button>

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{room.name}</h1>
            <div className="flex items-center gap-3 mt-1">
              <p className="text-blue-600 font-bold text-lg">{vnd(room.price)}<span className="text-slate-400 text-sm font-normal">/tháng</span></p>
              <button onClick={onEdit} className="px-3 py-1 text-xs font-medium text-slate-500 bg-slate-100 border border-slate-200 rounded-lg hover:bg-yellow-50 hover:text-yellow-700 hover:border-yellow-300 transition-colors flex items-center gap-1">
                <HiPencil size={12} /> Đổi giá
              </button>
            </div>
          </div>
          <span className={`text-sm px-3 py-1.5 rounded-full font-medium ${tenants.length > 0 ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
            {tenants.length > 0 ? `Đang thuê • ${tenants.length} người` : 'Trống'}
          </span>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5">
          <div className="bg-slate-50 rounded-xl p-3 text-center">
            <p className="text-xs text-slate-500">Tổng doanh thu</p>
            <p className="text-lg font-bold text-emerald-600 mt-0.5">{vnd(totalRevenue)}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 text-center">
            <p className="text-xs text-slate-500">Chưa thanh toán</p>
            <p className="text-lg font-bold text-yellow-600 mt-0.5">{vnd(pendingAmount)}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 text-center">
            <p className="text-xs text-slate-500">Số hóa đơn</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">{bills.length}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 text-center">
            <p className="text-xs text-slate-500">Điện TB/tháng</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {bills.length > 0 ? Math.round(bills.reduce((s, b) => s + (b.electricity_new - b.electricity_old), 0) / bills.length) : 0} kWh
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Revenue chart */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Doanh thu theo tháng</h2>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(1)}tr`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: number, name: string) => {
                  const labels: Record<string, string> = { rent: 'Tiền phòng', electricity: 'Tiền điện', water: 'Tiền nước' };
                  return [vnd(value), labels[name] || name];
                }} />
                <Bar dataKey="rent" stackId="a" fill="#3b82f6" name="rent" />
                <Bar dataKey="electricity" stackId="a" fill="#f59e0b" name="electricity" />
                <Bar dataKey="water" stackId="a" fill="#06b6d4" name="water" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[240px] flex items-center justify-center text-slate-400 text-sm">Chưa có dữ liệu</div>
          )}
          <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-blue-500" /> Tiền phòng</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-yellow-500" /> Tiền điện</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-cyan-500" /> Tiền nước</span>
          </div>
        </div>

        {/* Usage trend */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Tiêu thụ điện & nước</h2>
          {elTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={elTrend}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: number, name: string) => [value, name === 'kWh' ? 'Điện (kWh)' : 'Nước (m³)']} />
                <Line type="monotone" dataKey="kWh" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} name="kWh" />
                <Line type="monotone" dataKey="water" stroke="#06b6d4" strokeWidth={2} dot={{ r: 4 }} name="water" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[240px] flex items-center justify-center text-slate-400 text-sm">Chưa có dữ liệu</div>
          )}
          <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-yellow-500" /> Điện (kWh)</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-cyan-500" /> Nước (m³)</span>
          </div>
        </div>
      </div>

      {/* Tenants + Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Current tenants */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Người thuê ({tenants.length})</h2>
          </div>
          {tenants.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {tenants.map((t) => (
                <div key={t.id} className="px-5 py-3">
                  <p className="text-sm font-medium text-slate-900">{t.user_name}</p>
                  <p className="text-xs text-slate-500">{t.user_phone}</p>
                  {t.cccd_number && <p className="text-xs text-slate-400 mt-0.5">CCCD: {t.cccd_number}</p>}
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-8 text-center text-slate-400 text-sm">Chưa có ai thuê</div>
          )}
        </div>

        {/* Bill history */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Lịch sử hóa đơn</h2>
          </div>
          {sortedBills.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                    <th className="text-left px-4 py-2.5">Tháng</th>
                    <th className="text-right px-4 py-2.5">Điện (kWh)</th>
                    <th className="text-right px-4 py-2.5">Nước (m³)</th>
                    <th className="text-right px-4 py-2.5">Tổng tiền</th>
                    <th className="text-center px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedBills.map((b) => (
                    <tr key={b.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{monthLabel(b.month)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600">
                        {b.electricity_new - b.electricity_old}
                        <span className="text-xs text-slate-400 ml-1">({b.electricity_old}→{b.electricity_new})</span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-600">{b.water}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900">{vnd(b.total)}</td>
                      <td className="px-4 py-2.5 text-center"><StatusBadge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 py-8 text-center text-slate-400 text-sm">Chưa có hóa đơn nào</div>
          )}
        </div>
      </div>
    </div>
  );
}
