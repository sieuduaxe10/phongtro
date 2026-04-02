import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import api from '../lib/api';
import { vnd } from '../lib/format';
import { toast } from 'sonner';

interface SettingsData {
  electricity_price: number;
  water_price: number;
  bank_name: string;
  bank_account: string;
  bank_owner: string;
}

export default function Settings() {
  const { user, setElectricityPrice, setWaterPrice } = useStore();
  const [form, setForm] = useState<SettingsData>({
    electricity_price: 3500,
    water_price: 100000,
    bank_name: '',
    bank_account: '',
    bank_owner: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/settings').then(({ data }) => {
      setForm({
        electricity_price: data.electricity_price,
        water_price: data.water_price,
        bank_name: data.bank_name || '',
        bank_account: data.bank_account || '',
        bank_owner: data.bank_owner || '',
      });
      // Sync to Zustand store for other pages
      setElectricityPrice(data.electricity_price);
      setWaterPrice(data.water_price);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [setElectricityPrice, setWaterPrice]);

  const handleSave = async () => {
    if (form.electricity_price <= 0 || form.water_price <= 0) {
      toast.error('Giá phải lớn hơn 0');
      return;
    }
    setSaving(true);
    try {
      await api.put('/settings', form);
      setElectricityPrice(form.electricity_price);
      setWaterPrice(form.water_price);
      toast.success('Đã lưu cài đặt');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Không thể lưu');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Đang tải...</div>;

  const inputClass = 'w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all';

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Cài Đặt</h1>

      <div className="max-w-lg space-y-6">
        {/* Profile */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Thông tin cá nhân</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Họ tên</span>
              <span className="font-semibold text-slate-900">{user?.name}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Số điện thoại</span>
              <span className="font-semibold text-slate-900">{user?.phone}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-500">Vai trò</span>
              <span className="inline-flex px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold">
                {user?.role === 'landlord' ? 'Chủ trọ' : 'Người thuê'}
              </span>
            </div>
          </div>
        </div>

        {/* Price config - landlord only */}
        {user?.role === 'landlord' && (
          <>
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">Giá điện & nước</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Giá điện (VNĐ/kWh)</label>
                  <input type="number" min="0" value={form.electricity_price}
                    onChange={(e) => setForm({ ...form, electricity_price: Number(e.target.value) })}
                    className={inputClass} />
                  <p className="text-xs text-slate-400 mt-1.5">Áp dụng khi tạo hóa đơn mới</p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Giá nước (VNĐ/khối)</label>
                  <input type="number" min="0" value={form.water_price}
                    onChange={(e) => setForm({ ...form, water_price: Number(e.target.value) })}
                    className={inputClass} />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">Thông tin ngân hàng</h2>
              <p className="text-xs text-slate-500 mb-4">Hiển thị cho người thuê khi thanh toán</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Tên ngân hàng</label>
                  <input value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                    className={inputClass} placeholder="VietinBank" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Số tài khoản</label>
                  <input value={form.bank_account} onChange={(e) => setForm({ ...form, bank_account: e.target.value })}
                    className={inputClass} placeholder="108872110511" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Tên chủ tài khoản</label>
                  <input value={form.bank_owner} onChange={(e) => setForm({ ...form, bank_owner: e.target.value })}
                    className={inputClass} placeholder="NGUYEN VAN A" />
                </div>
              </div>
            </div>

            <button onClick={handleSave} disabled={saving}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded-2xl text-sm transition-all active:scale-[0.98]">
              {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
            </button>
          </>
        )}

        {/* Current prices for tenant */}
        {user?.role === 'tenant' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Bảng giá hiện tại</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Giá điện</span>
                <span className="font-semibold text-slate-900">{vnd(form.electricity_price)}/kWh</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Giá nước</span>
                <span className="font-semibold text-slate-900">{vnd(form.water_price)}/khối</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
