import { useEffect, useState } from 'react';
import api from '../lib/api';
import type { Room, Tenant, User } from '../lib/types';
import Modal from '../components/Modal';
import { toast } from 'sonner';
import { HiPlus, HiTrash } from 'react-icons/hi';

export default function Tenants() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenantUsers, setTenantUsers] = useState<User[]>([]);
  const [allTenants, setAllTenants] = useState<(Tenant & { room_price?: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ user_id: '', room_id: '', cccd_number: '' });

  const load = async () => {
    try {
      const [roomsRes, usersRes] = await Promise.all([
        api.get('/rooms'),
        api.get('/tenants/users'),
      ]);
      setRooms(roomsRes.data);
      setTenantUsers(usersRes.data);

      // Load all tenants across rooms
      const results = await Promise.all(
        roomsRes.data.map((r: Room) =>
          api.get(`/tenants/room/${r.id}`).then((res) =>
            res.data.map((t: Tenant) => ({ ...t, room_name: r.name, room_price: r.price }))
          )
        )
      );
      setAllTenants(results.flat());
    } catch {
      toast.error('Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/tenants', {
        user_id: Number(form.user_id),
        room_id: Number(form.room_id),
        cccd_number: form.cccd_number || null,
      });
      toast.success('Đã thêm người thuê');
      setShowForm(false);
      setForm({ user_id: '', room_id: '', cccd_number: '' });
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Thất bại');
    }
  };

  const handleRemove = async (t: Tenant) => {
    if (!confirm(`Xóa ${t.user_name} khỏi phòng?`)) return;
    try {
      await api.delete(`/tenants/${t.id}`);
      toast.success('Đã xóa người thuê');
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Thất bại');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-400">Đang tải...</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Người Thuê</h1>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-colors">
          <HiPlus size={18} /> Thêm Người Thuê
        </button>
      </div>

      {/* Tenant Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-3">Họ tên</th>
                <th className="text-left px-4 py-3">SĐT</th>
                <th className="text-left px-4 py-3">Phòng</th>
                <th className="text-left px-4 py-3">CCCD</th>
                <th className="text-center px-4 py-3">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {allTenants.map((t) => (
                <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{t.user_name}</td>
                  <td className="px-4 py-3 text-slate-600">{t.user_phone}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-medium">
                      {t.room_name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{t.cccd_number || '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => handleRemove(t)} className="p-1.5 text-slate-400 hover:text-red-600 transition-colors" title="Xóa">
                      <HiTrash size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {allTenants.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-12 text-center text-slate-400">Chưa có người thuê nào.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Modal */}
      <Modal title="Thêm Người Thuê Vào Phòng" open={showForm} onClose={() => setShowForm(false)}>
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Người thuê</label>
            <select required value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Chọn người thuê</option>
              {tenantUsers.map((u) => (
                <option key={u.id} value={u.id}>{u.name} — {u.phone}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Phòng</label>
            <select required value={form.room_id} onChange={(e) => setForm({ ...form, room_id: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Chọn phòng</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Số CCCD <span className="text-slate-400">(tùy chọn)</span></label>
            <input value={form.cccd_number} onChange={(e) => setForm({ ...form, cccd_number: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="0123456789xx"
            />
          </div>
          <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl text-sm transition-colors">
            Thêm
          </button>
        </form>
      </Modal>
    </div>
  );
}
