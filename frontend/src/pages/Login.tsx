import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import api from '../lib/api';
import { toast } from 'sonner';

export default function Login() {
  const [searchParams] = useSearchParams();
  const isAdmin = searchParams.get('admin') === '1';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', phone: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { setAuth } = useStore();
  const navigate = useNavigate();

  const set = (key: string, val: string) => setForm((f) => ({ ...f, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'register') {
        const { data } = await api.post('/register', { ...form, role: 'tenant' });
        setAuth(data.user, data.token);
        toast.success('Đăng ký thành công!');
        navigate('/');
      } else {
        const { data } = await api.post('/login', { phone: form.phone, password: form.password });
        if (isAdmin && data.user.role !== 'landlord') {
          toast.error('Tài khoản này không phải chủ trọ');
          setLoading(false);
          return;
        }
        setAuth(data.user, data.token);
        toast.success('Đăng nhập thành công!');
        navigate('/');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Có lỗi xảy ra');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus:bg-white transition-all';

  return (
    <div className={`min-h-screen flex items-center justify-center px-4 py-8 ${isAdmin ? 'bg-slate-900' : 'bg-gradient-to-br from-blue-50 via-white to-slate-50'}`}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">{isAdmin ? '🔑' : '🏠'}</div>
          <h1 className={`text-2xl font-bold tracking-tight ${isAdmin ? 'text-white' : 'text-slate-900'}`}>
            {isAdmin ? 'Quản Trị Nhà Trọ' : 'Nhà Trọ Online'}
          </h1>
          <p className={`mt-1.5 text-sm ${isAdmin ? 'text-slate-400' : 'text-slate-500'}`}>
            {isAdmin ? 'Đăng nhập tài khoản chủ trọ' : 'Tìm phòng trọ phù hợp cho bạn'}
          </p>
        </div>

        <div className={`rounded-2xl shadow-xl p-6 ${isAdmin ? 'bg-slate-800 border border-slate-700' : 'bg-white border border-slate-200/60'}`}>
          {/* Tab switch — tenant only */}
          {!isAdmin && (
            <div className="flex bg-slate-100 rounded-2xl p-1 mb-6">
              {(['login', 'register'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all ${
                    mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {m === 'login' ? 'Đăng nhập' : 'Đăng ký'}
                </button>
              ))}
            </div>
          )}

          {isAdmin && (
            <h2 className="text-lg font-bold text-white mb-5">Đăng nhập Admin</h2>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && !isAdmin && (
              <div>
                <label className={`block text-sm font-semibold mb-1.5 ${isAdmin ? 'text-slate-300' : 'text-slate-700'}`}>Họ tên</label>
                <input
                  required value={form.name} onChange={(e) => set('name', e.target.value)}
                  className={isAdmin ? inputClass.replace('bg-slate-50', 'bg-slate-700').replace('border-slate-200', 'border-slate-600').replace('text-slate-900', 'text-white').replace('placeholder:text-slate-400', 'placeholder:text-slate-500') : inputClass}
                  placeholder="Nguyễn Văn A"
                />
              </div>
            )}

            <div>
              <label className={`block text-sm font-semibold mb-1.5 ${isAdmin ? 'text-slate-300' : 'text-slate-700'}`}>Số điện thoại</label>
              <input
                required value={form.phone} onChange={(e) => set('phone', e.target.value)}
                className={isAdmin ? inputClass.replace('bg-slate-50', 'bg-slate-700').replace('border-slate-200', 'border-slate-600').replace('text-slate-900', 'text-white').replace('placeholder:text-slate-400', 'placeholder:text-slate-500') : inputClass}
                placeholder="0901234567"
              />
            </div>

            <div>
              <label className={`block text-sm font-semibold mb-1.5 ${isAdmin ? 'text-slate-300' : 'text-slate-700'}`}>Mật khẩu</label>
              <input
                required type="password" minLength={6}
                value={form.password} onChange={(e) => set('password', e.target.value)}
                className={isAdmin ? inputClass.replace('bg-slate-50', 'bg-slate-700').replace('border-slate-200', 'border-slate-600').replace('text-slate-900', 'text-white').replace('placeholder:text-slate-400', 'placeholder:text-slate-500') : inputClass}
                placeholder="Tối thiểu 6 ký tự"
              />
            </div>

            <button
              type="submit" disabled={loading}
              className={`w-full py-3 font-semibold rounded-2xl text-sm transition-all active:scale-[0.98] ${
                isAdmin
                  ? 'bg-violet-600 hover:bg-violet-700 disabled:bg-violet-800 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white shadow-lg shadow-blue-600/20'
              }`}
            >
              {loading ? 'Đang xử lý...' : mode === 'register' ? 'Đăng ký' : 'Đăng nhập'}
            </button>
          </form>

          <div className={`mt-5 pt-4 border-t text-center text-sm ${isAdmin ? 'border-slate-700' : 'border-slate-100'}`}>
            {isAdmin ? (
              <a href="/login" className="text-violet-400 hover:text-violet-300 font-semibold transition-colors">
                ← Về trang người thuê
              </a>
            ) : (
              <a href="/login?admin=1" className="text-slate-400 hover:text-slate-600 font-medium transition-colors">
                Đăng nhập chủ trọ →
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
