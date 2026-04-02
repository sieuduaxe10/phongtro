import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { vnd } from '../lib/format';
import Modal from '../components/Modal';
import { toast } from 'sonner';
import { HiUsers, HiLocationMarker } from 'react-icons/hi';

interface AvailableRoom {
  id: number;
  name: string;
  price: number;
  landlord_id: number;
  landlord_name: string;
  tenant_count: number;
}

export default function BrowseRooms() {
  const [rooms, setRooms] = useState<AvailableRoom[]>([]);
  const [myRoomIds, setMyRoomIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [requestModal, setRequestModal] = useState<AvailableRoom | null>(null);
  const [cccd, setCccd] = useState('');
  const navigate = useNavigate();

  const load = async () => {
    try {
      const [pubRes, myRes] = await Promise.all([
        api.get('/public/rooms'),
        api.get('/rooms'),
      ]);
      setRooms(pubRes.data);
      setMyRoomIds(new Set(myRes.data.map((r: any) => r.id)));
    } catch {
      toast.error('Không thể tải danh sách phòng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestModal) return;
    try {
      const { data } = await api.post('/tenants/request', {
        room_id: requestModal.id,
        cccd_number: cccd || null,
      });
      toast.success(data.message || 'Đã đăng ký phòng thành công!');
      setRequestModal(null);
      setCccd('');
      // Redirect to bills page so tenant can pay first month immediately
      navigate('/my-bills');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Không thể đăng ký phòng');
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Đang tải...</div>;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Tìm Phòng Trọ</h1>
        <p className="text-sm text-slate-500 mt-1">Chọn phòng phù hợp và đăng ký ngay</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {rooms.map((room) => {
          const isMyRoom = myRoomIds.has(room.id);
          return (
            <div key={room.id} className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${isMyRoom ? 'border-green-300 ring-1 ring-green-200' : 'border-slate-200'}`}>
              <div className="p-5">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-lg font-semibold text-slate-900">{room.name}</h3>
                  {isMyRoom && (
                    <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 font-medium">Phòng của bạn</span>
                  )}
                </div>

                <p className="text-2xl font-bold text-blue-600 mt-2">{vnd(room.price)}</p>
                <p className="text-xs text-slate-400">/ tháng</p>

                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-slate-500">
                    <HiLocationMarker size={16} />
                    <span>Chủ trọ: {room.landlord_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <HiUsers size={16} />
                    <span>{room.tenant_count} người đang ở</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 px-5 py-3 bg-slate-50">
                {isMyRoom ? (
                  <p className="text-sm text-green-600 font-medium text-center">Bạn đang thuê phòng này</p>
                ) : (
                  <button
                    onClick={() => setRequestModal(room)}
                    className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-colors"
                  >
                    Đăng ký thuê
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {rooms.length === 0 && (
          <div className="col-span-full text-center py-16 text-slate-400">
            Chưa có phòng trọ nào. Vui lòng quay lại sau.
          </div>
        )}
      </div>

      {/* Request Modal */}
      <Modal title="Đăng Ký Thuê Phòng" open={!!requestModal} onClose={() => setRequestModal(null)}>
        {requestModal && (
          <form onSubmit={handleRequest} className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm">
              <p className="font-medium text-blue-900">{requestModal.name}</p>
              <p className="text-blue-700 font-bold text-lg mt-1">{vnd(requestModal.price)}/tháng</p>
              <p className="text-blue-600 text-xs mt-1">Chủ trọ: {requestModal.landlord_name}</p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
              Sau khi đăng ký, bạn sẽ cần thanh toán tiền phòng tháng đầu tiên ngay.
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Số CCCD <span className="text-slate-400">(tùy chọn)</span>
              </label>
              <input
                value={cccd} onChange={(e) => setCccd(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Nhập số CCCD..."
              />
            </div>

            <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl text-sm transition-colors">
              Xác nhận đăng ký & Thanh toán
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
