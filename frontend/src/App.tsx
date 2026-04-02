import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useStore } from './lib/store';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Rooms from './pages/Rooms';
import Tenants from './pages/Tenants';
import Bills from './pages/Bills';
import MyBills from './pages/MyBills';
import BrowseRooms from './pages/BrowseRooms';
import AdminUsers from './pages/AdminUsers';
import Settings from './pages/Settings';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token } = useStore();
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RoleGuard({ role, children }: { role: string; children: React.ReactNode }) {
  const { user } = useStore();
  if (user?.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Dashboard />} />

          {/* Landlord-only routes */}
          <Route path="/rooms" element={<RoleGuard role="landlord"><Rooms /></RoleGuard>} />
          <Route path="/tenants" element={<RoleGuard role="landlord"><Tenants /></RoleGuard>} />
          <Route path="/bills" element={<RoleGuard role="landlord"><Bills /></RoleGuard>} />
          <Route path="/admin/users" element={<RoleGuard role="landlord"><AdminUsers /></RoleGuard>} />

          {/* Tenant-only routes */}
          <Route path="/my-bills" element={<RoleGuard role="tenant"><MyBills /></RoleGuard>} />
          <Route path="/browse-rooms" element={<RoleGuard role="tenant"><BrowseRooms /></RoleGuard>} />

          {/* Shared routes */}
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
