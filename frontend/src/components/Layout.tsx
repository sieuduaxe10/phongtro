import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useStore } from '../lib/store';
import { HiHome, HiOfficeBuilding, HiCash, HiUsers, HiCog, HiLogout, HiMenuAlt2, HiSearch, HiUserGroup, HiX } from 'react-icons/hi';
import { useState } from 'react';
import { Toaster } from 'sonner';

const landlordNav = [
  { to: '/', icon: HiHome, label: 'Tổng Quan' },
  { to: '/rooms', icon: HiOfficeBuilding, label: 'Phòng' },
  { to: '/tenants', icon: HiUsers, label: 'Người Thuê' },
  { to: '/bills', icon: HiCash, label: 'Hóa Đơn' },
  { to: '/admin/users', icon: HiUserGroup, label: 'Người Dùng' },
  { to: '/settings', icon: HiCog, label: 'Cài Đặt' },
];

const tenantNav = [
  { to: '/', icon: HiHome, label: 'Tổng Quan' },
  { to: '/browse-rooms', icon: HiSearch, label: 'Tìm Phòng' },
  { to: '/my-bills', icon: HiCash, label: 'Hóa Đơn' },
  { to: '/settings', icon: HiCog, label: 'Cài Đặt' },
];

export default function Layout() {
  const { user, logout } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isLandlord = user?.role === 'landlord';
  const nav = isLandlord ? landlordNav : tenantNav;
  const { pendingPayments } = useStore();

  const handleLogout = () => { logout(); navigate('/login'); };

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  // Theme
  const theme = isLandlord
    ? {
        sidebar: 'bg-slate-900',
        border: 'border-slate-800',
        title: 'text-white',
        subtitle: 'text-slate-400',
        navText: 'text-slate-400',
        navHover: 'hover:bg-slate-800 hover:text-white',
        navActive: 'bg-slate-800 text-white',
        avatar: 'bg-violet-600 text-white',
        logoutHover: 'text-red-400 hover:bg-red-900/30',
        brand: '🔑 Admin Nhà Trọ',
        mobileHeaderBg: 'bg-slate-900 border-slate-800',
        mobileText: 'text-white',
      }
    : {
        sidebar: 'bg-white',
        border: 'border-slate-200',
        title: 'text-slate-900',
        subtitle: 'text-slate-500',
        navText: 'text-slate-500',
        navHover: 'hover:bg-blue-50 hover:text-blue-700',
        navActive: 'bg-blue-50 text-blue-700',
        avatar: 'bg-blue-100 text-blue-700',
        logoutHover: 'text-red-500 hover:bg-red-50',
        brand: '🏠 Nhà Trọ Online',
        mobileHeaderBg: 'bg-white border-slate-200',
        mobileText: 'text-slate-900',
      };

  return (
    <div className="flex h-screen bg-slate-50">
      <Toaster position="top-center" richColors closeButton toastOptions={{ className: 'font-sans' }} />

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50 w-72 lg:w-64 ${theme.sidebar} border-r ${theme.border} flex flex-col
        transform transition-transform duration-200 ease-out lg:transform-none
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Header */}
        <div className={`px-5 py-5 border-b ${theme.border}`}>
          <div className="flex items-center justify-between">
            <h1 className={`text-lg font-bold ${theme.title} tracking-tight`}>{theme.brand}</h1>
            <button onClick={() => setSidebarOpen(false)} className={`lg:hidden p-1 rounded-lg ${theme.navText}`}>
              <HiX size={20} />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl ${theme.avatar} flex items-center justify-center text-sm font-bold shrink-0`}>
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${theme.title} truncate`}>{user?.name}</p>
              <p className={`text-xs ${theme.subtitle}`}>
                {isLandlord ? 'Chủ trọ' : 'Người thuê'}
              </p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {nav.map(({ to, icon: Icon, label }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all ${
                isActive(to) ? theme.navActive : `${theme.navText} ${theme.navHover}`
              }`}
            >
              <Icon size={19} className="shrink-0" />
              <span className="flex-1">{label}</span>
              {/* Badge for pending payments on Bills page */}
              {to === '/bills' && isLandlord && pendingPayments > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-500 text-white rounded-full min-w-[18px] text-center">
                  {pendingPayments}
                </span>
              )}
            </Link>
          ))}
        </nav>

        {/* Logout */}
        <div className={`px-3 py-4 border-t ${theme.border}`}>
          <button
            onClick={handleLogout}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold w-full transition-colors ${theme.logoutHover}`}
          >
            <HiLogout size={19} />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Mobile header */}
        <header className={`lg:hidden ${theme.mobileHeaderBg} border-b px-4 py-3 flex items-center gap-3 shrink-0`}>
          <button onClick={() => setSidebarOpen(true)} className={`p-1.5 rounded-lg ${theme.mobileText}`}>
            <HiMenuAlt2 size={22} />
          </button>
          <h1 className={`text-base font-bold ${theme.mobileText} tracking-tight`}>{theme.brand}</h1>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
