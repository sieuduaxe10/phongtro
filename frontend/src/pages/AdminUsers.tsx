import { useEffect, useState } from 'react';
import api from '../lib/api';
import type { User } from '../lib/types';
import Modal from '../components/Modal';
import { toast } from 'sonner';
import { HiPlus, HiTrash } from 'react-icons/hi';

export default function AdminUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', password: '', role: 'tenant' });

  const load = async () => {
    try {
      const { data } = await api.get('/admin/users');
      setUsers(data);
    } catch {
      toast.error('Không thể tải danh sách');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/users', form);
      toast.success(`Đã tạo tài khoản ${form.role === 'landlord' ? 'chủ trọ' : 'người thuê'}`);
      setShowForm(false);
      setForm({ name: '', phone: '', password: '', role: 'tenant' });
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Thất bại');
    }
  };

  const handleDelete = async (user: User) => {
    if (!confirm(`Xóa người dùng "${user.name}"?`)) return;
    try {
      await api.delete(`/admin/users/${user.id}`);
      toast.success('Đã xóa');
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Không thể xóa');
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Đang tải...</div>;

  const landlords = users.filter((u) => u.role === 'landlord');
  const tenantList = users.filter((u) => u.role === 'tenant');

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Quản Lý Người Dùng</h1>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-medium transition-colors">
          <HiPlus size={18} /> Tạo Tài Khoản
        </button>
      </div>

      {/* Landlords */}
      <div className="mb-8">
        <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-purple-500" />
          Chủ trọ ({landlords.length})
        </h2>
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-3">ID</th>
                <th className="text-left px-4 py-3">Họ tên</th>
                <th className="text-left px-4 py-3">SĐT</th>
                <th className="text-left px-4 py-3">Ngày tạo</th>
                <th className="text-center px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {landlords.map((u) => (
                <tr key={u.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-400 text-xs">#{u.id}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.phone}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{u.created_at ? new Date(u.created_at).toLocaleDateString('vi-VN') : '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => handleDelete(u)} className="p-1.5 text-slate-400 hover:text-red-600" title="Xóa">
                      <HiTrash size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {landlords.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Chưa có chủ trọ nào</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tenants */}
      <div>
        <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          Người thuê ({tenantList.length})
        </h2>
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-3">ID</th>
                <th className="text-left px-4 py-3">Họ tên</th>
                <th className="text-left px-4 py-3">SĐT</th>
                <th className="text-left px-4 py-3">Ngày tạo</th>
                <th className="text-center px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {tenantList.map((u) => (
                <tr key={u.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-400 text-xs">#{u.id}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.phone}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{u.created_at ? new Date(u.created_at).toLocaleDateString('vi-VN') : '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => handleDelete(u)} className="p-1.5 text-slate-400 hover:text-red-600" title="Xóa">
                      <HiTrash size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {tenantList.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Chưa có người thuê nào</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      <Modal title="Tạo Tài Khoản Mới" open={showForm} onClose={() => setShowForm(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Vai trò</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="tenant">Người thuê</option>
              <option value="landlord">Chủ trọ</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Họ tên</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Nguyễn Văn A" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Số điện thoại</label>
            <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="0901234567" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Mật khẩu</label>
            <input required type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Tối thiểu 6 ký tự" />
          </div>
          <button type="submit" className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl text-sm transition-colors">
            Tạo tài khoản
          </button>
        </form>
      </Modal>
    </div>
  );
}
