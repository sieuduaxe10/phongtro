import { useEffect, useState, useMemo } from 'react';
import { useStore } from '../lib/store';
import api from '../lib/api';
import type { Room, Bill, Tenant } from '../lib/types';
import { vnd, monthLabel } from '../lib/format';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { HiOfficeBuilding, HiCash, HiUsers, HiExclamationCircle, HiClipboardCheck, HiTrendingUp } from 'react-icons/hi';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

export default function Dashboard() {
  const { user, setElectricityPrice, setWaterPrice, setPendingPayments } = useStore();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [roomsRes, billsRes] = await Promise.all([
          api.get('/rooms'),
          user?.role === 'landlord' ? api.get('/bills/all') : api.get('/bills/my'),
        ]);
        setRooms(roomsRes.data);
        setBills(billsRes.data);

        // Sync settings from server
        try {
          const settingsRes = await api.get('/settings');
          if (settingsRes.data) {
            setElectricityPrice(settingsRes.data.electricity_price);
            setWaterPrice(settingsRes.data.water_price);
          }
        } catch { /* ignore */ }

        if (user?.role === 'landlord') {
          // Load tenant counts and pending payments
          if (roomsRes.data.length > 0) {
            const tenantResults = await Promise.all(
              roomsRes.data.map((r: Room) => api.get(`/tenants/room/${r.id}`))
            );
            setTenants(tenantResults.flatMap((r) => r.data));
          }
          // Count pending payments for notification badge
          try {
            const paymentsRes = await api.get('/payments/all');
            const pendingCount = paymentsRes.data.filter((p: any) => p.status === 'PENDING').length;
            setPendingPayments(pendingCount);
          } catch { /* ignore */ }
        }
      } catch { /* ignore */ } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.role]);

  // Computed data
  const occupiedRoomIds = useMemo(() => new Set(tenants.map((t) => t.room_id)), [tenants]);
  const pending = useMemo(() => bills.filter((b) => b.status === 'PENDING'), [bills]);
  const paid = useMemo(() => bills.filter((b) => b.status === 'PAID'), [bills]);
  const confirmed = useMemo(() => bills.filter((b) => b.status === 'CONFIRMED'), [bills]);

  // Revenue by month (last 6 months)
  const revenueByMonth = useMemo(() => {
    const months: Record<string, { month: string; confirmed: number; pending: number; paid: number }> = {};
    // Generate last 6 months
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = d.toISOString().slice(0, 7);
      months[key] = { month: key, confirmed: 0, pending: 0, paid: 0 };
    }
    bills.forEach((b) => {
      if (months[b.month]) {
        if (b.status === 'CONFIRMED') months[b.month].confirmed += b.total;
        else if (b.status === 'PAID') months[b.month].paid += b.total;
        else months[b.month].pending += b.total;
      }
    });
    return Object.values(months).map((m) => ({ ...m, label: monthLabel(m.month) }));
  }, [bills]);

  // Revenue per room
  const revenueByRoom = useMemo(() => {
    const roomMap: Record<number, { name: string; total: number }> = {};
    bills.forEach((b) => {
      if (b.status === 'CONFIRMED' || b.status === 'PAID') {
        if (!roomMap[b.room_id]) roomMap[b.room_id] = { name: b.room_name || `Phòng ${b.room_id}`, total: 0 };
        roomMap[b.room_id].total += b.total;
      }
    });
    return Object.values(roomMap).sort((a, b) => b.total - a.total);
  }, [bills]);

  const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-400">Đang tải...</div>;
  }

  const currentMonth = new Date().toISOString().slice(0, 7);
  const thisMonthConfirmed = confirmed.filter((b) => b.month === currentMonth).reduce((s, b) => s + b.total, 0);
  const thisMonthPaid = paid.filter((b) => b.month === currentMonth).reduce((s, b) => s + b.total, 0);
  const totalPendingAmount = pending.reduce((s, b) => s + b.total, 0);
  const totalAllRevenue = [...confirmed, ...paid].reduce((s, b) => s + b.total, 0);

  // ==================== LANDLORD DASHBOARD ====================
  if (user?.role === 'landlord') {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Tổng Quan</h1>
          <p className="text-sm text-slate-500">{monthLabel(currentMonth)}</p>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
          <StatCard
            icon={<HiOfficeBuilding size={20} className="text-blue-600" />}
            label="Tổng phòng"
            value={rooms.length}
            color="bg-blue-100"
          />
          <StatCard
            icon={<HiUsers size={20} className="text-emerald-600" />}
            label="Đang thuê"
            value={`${rooms.filter((r) => occupiedRoomIds.has(r.id)).length}/${rooms.length}`}
            color="bg-emerald-100"
          />
          <StatCard
            icon={<HiCash size={20} className="text-purple-600" />}
            label="Doanh thu tháng"
            value={vnd(thisMonthConfirmed + thisMonthPaid)}
            color="bg-purple-100"
          />
          <StatCard
            icon={<HiExclamationCircle size={20} className="text-yellow-600" />}
            label="Chưa thanh toán"
            value={`${pending.length} (${vnd(totalPendingAmount)})`}
            color="bg-yellow-100"
          />
          <StatCard
            icon={<HiClipboardCheck size={20} className="text-orange-600" />}
            label="Chờ xác nhận"
            value={paid.length}
            color="bg-orange-100"
          />
          <StatCard
            icon={<HiTrendingUp size={20} className="text-indigo-600" />}
            label="Tổng doanh thu"
            value={vnd(totalAllRevenue)}
            color="bg-indigo-100"
          />
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Revenue bar chart */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Doanh thu 6 tháng gần nhất</h2>
            {revenueByMonth.some((m) => m.confirmed + m.pending + m.paid > 0) ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={revenueByMonth} barGap={2}>
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(1)}tr`} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value: number, name: string) => [vnd(value), name === 'confirmed' ? 'Đã xác nhận' : name === 'paid' ? 'Đã đóng' : 'Chưa đóng']}
                    labelFormatter={(label) => label}
                  />
                  <Bar dataKey="confirmed" stackId="a" fill="#10b981" name="confirmed" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="paid" stackId="a" fill="#3b82f6" name="paid" />
                  <Bar dataKey="pending" stackId="a" fill="#f59e0b" name="pending" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[280px] text-slate-400 text-sm">Chưa có dữ liệu</div>
            )}
            <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-emerald-500" /> Đã xác nhận</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-blue-500" /> Đã đóng</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-yellow-500" /> Chưa đóng</span>
            </div>
          </div>

          {/* Revenue per room pie */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Doanh thu theo phòng</h2>
            {revenueByRoom.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={revenueByRoom} dataKey="total" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={2}>
                      {revenueByRoom.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => vnd(value)} />
                    <Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </>
            ) : (
              <div className="flex items-center justify-center h-[220px] text-slate-400 text-sm">Chưa có dữ liệu</div>
            )}
          </div>
        </div>

        {/* Two-column: Unpaid bills + Empty rooms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Unpaid bills */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Hóa đơn chưa thanh toán</h2>
              <span className="text-xs px-2 py-1 rounded-full bg-yellow-100 text-yellow-700 font-medium">{pending.length}</span>
            </div>
            {pending.length > 0 ? (
              <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
                {pending.map((bill) => (
                  <div key={bill.id} className="px-5 py-3 flex items-center justify-between hover:bg-slate-50">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{bill.room_name}</p>
                      <p className="text-xs text-slate-500">{monthLabel(bill.month)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-red-600">{vnd(bill.total)}</p>
                      <StatusBadge status={bill.status} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-8 text-center text-slate-400 text-sm">Tất cả đã thanh toán!</div>
            )}
          </div>

          {/* Paid awaiting confirmation + Empty rooms */}
          <div className="space-y-6">
            {/* Paid awaiting confirm */}
            {paid.length > 0 && (
              <div className="bg-white rounded-2xl border border-blue-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-blue-100 bg-blue-50 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-blue-900">Chờ xác nhận thanh toán</h2>
                  <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-700 font-medium">{paid.length}</span>
                </div>
                <div className="divide-y divide-gray-100 max-h-48 overflow-y-auto">
                  {paid.map((bill) => (
                    <div key={bill.id} className="px-5 py-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{bill.room_name}</p>
                        <p className="text-xs text-slate-500">{monthLabel(bill.month)}</p>
                      </div>
                      <p className="text-sm font-bold text-blue-600">{vnd(bill.total)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty rooms */}
            {rooms.filter((r) => !occupiedRoomIds.has(r.id)).length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h2 className="text-base font-semibold text-slate-900">Phòng trống</h2>
                </div>
                <div className="p-4 grid grid-cols-2 gap-3">
                  {rooms.filter((r) => !occupiedRoomIds.has(r.id)).map((room) => (
                    <div key={room.id} className="border border-dashed border-slate-300 rounded-xl p-3 text-center">
                      <p className="font-medium text-slate-900 text-sm">{room.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{vnd(room.price)}/tháng</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Room revenue table */}
            {revenueByRoom.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h2 className="text-base font-semibold text-slate-900">Xếp hạng doanh thu</h2>
                </div>
                <div className="divide-y divide-gray-100">
                  {revenueByRoom.map((room, i) => (
                    <div key={room.name} className="px-5 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${i === 0 ? 'bg-yellow-500' : i === 1 ? 'bg-slate-400' : i === 2 ? 'bg-orange-400' : 'bg-slate-300'}`}>
                          {i + 1}
                        </span>
                        <span className="text-sm font-medium text-slate-900">{room.name}</span>
                      </div>
                      <span className="text-sm font-bold text-slate-900">{vnd(room.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== TENANT DASHBOARD ====================
  const myPending = pending.reduce((s, b) => s + b.total, 0);

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Xin chào, {user?.name}</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard
          icon={<HiOfficeBuilding size={20} className="text-blue-600" />}
          label="Phòng của tôi"
          value={rooms.length}
          color="bg-blue-100"
        />
        <StatCard
          icon={<HiExclamationCircle size={20} className="text-yellow-600" />}
          label="Hóa đơn chưa đóng"
          value={pending.length}
          color="bg-yellow-100"
        />
        <StatCard
          icon={<HiCash size={20} className="text-red-600" />}
          label="Tổng cần thanh toán"
          value={vnd(myPending)}
          color="bg-red-100"
        />
      </div>

      {/* Payment history chart */}
      {bills.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-8">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Lịch sử hóa đơn</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={revenueByMonth}>
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(1)}tr`} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value: number, name: string) => [vnd(value), name === 'confirmed' ? 'Đã xác nhận' : name === 'paid' ? 'Đã đóng' : 'Chưa đóng']} />
              <Bar dataKey="confirmed" stackId="a" fill="#10b981" name="confirmed" />
              <Bar dataKey="paid" stackId="a" fill="#3b82f6" name="paid" />
              <Bar dataKey="pending" stackId="a" fill="#f59e0b" name="pending" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {pending.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-5">
          <h2 className="font-semibold text-yellow-800 mb-3">Cần thanh toán</h2>
          <div className="space-y-3">
            {pending.map((bill) => (
              <div key={bill.id} className="flex items-center justify-between bg-white rounded-xl p-4 border border-yellow-100">
                <div>
                  <p className="font-medium text-slate-900">{bill.room_name}</p>
                  <p className="text-sm text-slate-500">{monthLabel(bill.month)}</p>
                </div>
                <p className="text-lg font-bold text-red-600">{vnd(bill.total)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
