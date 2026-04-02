import { useEffect, useState } from 'react';
import api from '../lib/api';
import type { Bill } from '../lib/types';
import { vnd, monthLabel } from '../lib/format';
import { useStore } from '../lib/store';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { toast } from 'sonner';
import { HiExclamationCircle, HiClipboardCopy, HiQrcode, HiCheckCircle, HiXCircle } from 'react-icons/hi';

interface BankInfo {
  bank_name: string;
  bank_account: string;
  bank_owner: string;
  electricity_price: number;
  water_price: number;
}

const BANK_BINS: Record<string, string> = {
  VietinBank: '970415', vietinbank: '970415', ICB: '970415',
  Vietcombank: '970436', VCB: '970436', BIDV: '970418', bidv: '970418',
  Techcombank: '970407', TCB: '970407', MBBank: '970422', MB: '970422',
  ACB: '970416', TPBank: '970423', Sacombank: '970403', VPBank: '970432',
  SHB: '970443', HDBank: '970437', Agribank: '970405',
};

function getBankBin(bankName: string): string {
  for (const [key, bin] of Object.entries(BANK_BINS)) {
    if (bankName.toLowerCase().includes(key.toLowerCase())) return bin;
  }
  return '970415';
}

function removeDiacritics(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

export default function MyBills() {
  const { user } = useStore();
  const [bills, setBills] = useState<Bill[]>([]);
  const [bankInfo, setBankInfo] = useState<BankInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [payBill, setPayBill] = useState<Bill | null>(null);
  const [proofImage, setProofImage] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rejectedNotes, setRejectedNotes] = useState<Record<number, string>>({});

  const load = async () => {
    try {
      const { data } = await api.get('/bills/my');
      setBills(data);
      if (data.length > 0) {
        const settingsRes = await api.get(`/settings/room/${data[0].room_id}`);
        setBankInfo(settingsRes.data);
      }
      // Check for rejected payments to show notes
      const notes: Record<number, string> = {};
      for (const bill of data) {
        try {
          const payRes = await api.get(`/payments/bill/${bill.id}`);
          const rejected = payRes.data.find((p: any) => p.status === 'REJECTED');
          if (rejected?.note) notes[bill.id] = rejected.note;
        } catch { /* ignore */ }
      }
      setRejectedNotes(notes);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh không được quá 5MB');
      return;
    }
    setProofFile(file);
    setProofPreview(URL.createObjectURL(file));
    setProofImage(''); // clear URL input if using file
  };

  const handlePay = async () => {
    if (!payBill || submitting) return;
    setSubmitting(true);
    try {
      let imageUrl = proofImage || null;

      // Upload file if selected
      if (proofFile) {
        setUploading(true);
        const formData = new FormData();
        formData.append('file', proofFile);
        const uploadRes = await api.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        imageUrl = uploadRes.data.url;
        setUploading(false);
      }

      await api.post('/payments', {
        bill_id: payBill.id,
        proof_image: imageUrl,
      });
      setBills((prev) => prev.map((b) => b.id === payBill.id ? { ...b, status: 'PAID' as const } : b));
      toast.success('Đã xác nhận thanh toán! Chủ trọ sẽ kiểm tra và duyệt.', { duration: 5000 });
      setPayBill(null);
      setProofImage('');
      setProofFile(null);
      setProofPreview(null);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Thất bại');
      setUploading(false);
    } finally {
      setSubmitting(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã copy ${label}`);
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Đang tải...</div>;

  const pending = bills.filter((b) => b.status === 'PENDING');
  const paid = bills.filter((b) => b.status === 'PAID');
  const totalPending = pending.reduce((s, b) => s + b.total, 0);
  const elPrice = bankInfo?.electricity_price ?? 3500;
  const wPrice = bankInfo?.water_price ?? 100000;

  const getQRUrl = (bill: Bill) => {
    if (!bankInfo?.bank_account) return null;
    const bin = getBankBin(bankInfo.bank_name);
    const roomName = removeDiacritics(bill.room_name || 'Phong');
    const tenantName = removeDiacritics(user?.name || 'Tenant');
    const month = bill.month.split('-')[1];
    const desc = `${roomName}-T${month}-${tenantName}`.replace(/\s+/g, '').slice(0, 50);
    return `https://img.vietqr.io/image/${bin}-${bankInfo.bank_account}-compact2.png?amount=${Math.round(bill.total)}&addInfo=${encodeURIComponent(desc)}&accountName=${encodeURIComponent(bankInfo.bank_owner)}`;
  };

  const getTransferDesc = (bill: Bill) =>
    removeDiacritics(`${bill.room_name || 'Phong'}-T${bill.month.split('-')[1]}-${user?.name || ''}`).replace(/\s+/g, '').slice(0, 50);

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Hóa Đơn Của Tôi</h1>

      {/* Pending banner */}
      {pending.length > 0 && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-2xl p-5">
          <div className="flex items-start gap-3">
            <HiExclamationCircle size={24} className="text-red-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-red-800">Bạn có {pending.length} hóa đơn chưa thanh toán</h2>
              <p className="text-red-700 text-lg font-bold mt-1">{vnd(totalPending)}</p>
              <p className="text-red-600 text-sm mt-1">Vui lòng thanh toán sớm để tránh phiền phức.</p>
            </div>
          </div>
        </div>
      )}

      {/* Paid waiting confirmation banner */}
      {paid.length > 0 && (
        <div className="mb-6 bg-blue-50 border border-blue-200 rounded-2xl p-5">
          <div className="flex items-start gap-3">
            <HiCheckCircle size={24} className="text-blue-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-blue-800">Đã thanh toán {paid.length} hóa đơn — đang chờ chủ trọ xác nhận</h2>
              <p className="text-blue-600 text-sm mt-1">Chủ trọ sẽ kiểm tra và duyệt thanh toán của bạn.</p>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {bills.map((bill) => {
          const usage = bill.electricity_new - bill.electricity_old;
          const isPending = bill.status === 'PENDING';
          const isPaid = bill.status === 'PAID';
          const isConfirmed = bill.status === 'CONFIRMED';
          return (
            <div key={bill.id} className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${
              isPending ? 'border-l-4 border-l-red-500 border-slate-200' :
              isPaid ? 'border-l-4 border-l-blue-500 border-slate-200' :
              isConfirmed ? 'border-l-4 border-l-green-500 border-slate-200' : 'border-slate-200'
            }`}>
              <div className="p-5">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">{bill.room_name}</h3>
                    <p className="text-sm text-slate-500">{monthLabel(bill.month)}</p>
                  </div>
                  <StatusBadge status={bill.status} />
                </div>

                <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tiền phòng</span>
                    <span className="text-slate-900">{vnd(bill.total - usage * elPrice - bill.water * wPrice)}</span>
                  </div>
                  {usage > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Điện ({usage} kWh)</span>
                      <span className="text-slate-900">{vnd(usage * elPrice)}</span>
                    </div>
                  )}
                  {bill.water > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Nước ({bill.water} m³)</span>
                      <span className="text-slate-900">{vnd(bill.water * wPrice)}</span>
                    </div>
                  )}
                  <hr className="border-slate-200" />
                  <div className="flex justify-between font-bold text-base">
                    <span className="text-slate-900">Tổng cộng</span>
                    <span className={isPending ? 'text-red-600' : isPaid ? 'text-blue-600' : 'text-green-600'}>{vnd(bill.total)}</span>
                  </div>
                </div>

                {/* Rejected warning */}
                {isPending && rejectedNotes[bill.id] && (
                  <div className="mt-4 bg-red-50 border border-red-200 rounded-xl p-3">
                    <p className="text-sm font-semibold text-red-800 flex items-center gap-1.5 mb-1">
                      <HiXCircle size={16} /> Chủ trọ từ chối thanh toán trước đó
                    </p>
                    <p className="text-xs text-red-700">{rejectedNotes[bill.id]}</p>
                    <p className="text-xs text-red-600 mt-1 font-medium">Vui lòng thanh toán lại và cung cấp ảnh chuyển khoản.</p>
                  </div>
                )}

                {isPending && (
                  <button
                    onClick={() => setPayBill(bill)}
                    className="mt-3 w-full py-3 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <HiQrcode size={18} />
                    {rejectedNotes[bill.id] ? 'Thanh toán lại' : 'Thanh toán ngay'}
                  </button>
                )}
                {isPaid && (
                  <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
                    <p className="text-sm text-blue-700 font-semibold flex items-center justify-center gap-1.5">
                      <HiCheckCircle size={16} /> Đã thanh toán — chờ chủ trọ xác nhận
                    </p>
                  </div>
                )}
                {isConfirmed && (
                  <div className="mt-4 bg-green-50 border border-green-200 rounded-xl p-3 text-center">
                    <p className="text-sm text-green-700 font-semibold flex items-center justify-center gap-1.5">
                      <HiCheckCircle size={16} /> Đã thanh toán xong
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {bills.length === 0 && (
          <div className="text-center py-16 text-slate-400">Chưa có hóa đơn nào.</div>
        )}
      </div>

      {/* Payment Modal with VietQR */}
      <Modal title="Thanh Toán Hóa Đơn" open={!!payBill} onClose={() => setPayBill(null)}>
        {payBill && (
          <div className="space-y-4">
            {/* Bill summary */}
            <div className="bg-slate-50 rounded-xl p-4 text-sm space-y-1">
              <div className="flex justify-between"><span className="text-slate-500">Phòng:</span><span className="font-semibold text-slate-900">{payBill.room_name}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Tháng:</span><span className="text-slate-900">{monthLabel(payBill.month)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Tổng tiền:</span><span className="font-bold text-red-600 text-lg">{vnd(payBill.total)}</span></div>
            </div>

            {/* VietQR Code */}
            {bankInfo?.bank_account && (
              <div className="text-center">
                <p className="text-sm font-semibold text-slate-900 mb-3">Quét mã QR để chuyển khoản</p>
                <div className="bg-white border border-slate-200 rounded-2xl p-3 inline-block">
                  <img src={getQRUrl(payBill)!} alt="VietQR" className="w-52 h-auto mx-auto"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                </div>
              </div>
            )}

            {/* Bank info */}
            {bankInfo?.bank_account && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-2 text-sm">
                <p className="font-semibold text-blue-900 text-xs uppercase tracking-wide">Chuyển khoản thủ công</p>
                <div className="flex justify-between items-center">
                  <span className="text-blue-600">Ngân hàng:</span>
                  <span className="font-semibold text-blue-900">{bankInfo.bank_name}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-blue-600">STK:</span>
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-blue-900">{bankInfo.bank_account}</span>
                    <button onClick={() => copyToClipboard(bankInfo.bank_account, 'STK')} className="p-1 text-blue-500 hover:text-blue-700"><HiClipboardCopy size={14} /></button>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-blue-600">Chủ TK:</span>
                  <span className="font-semibold text-blue-900">{bankInfo.bank_owner}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-blue-600">Số tiền:</span>
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-blue-900">{vnd(payBill.total)}</span>
                    <button onClick={() => copyToClipboard(String(Math.round(payBill.total)), 'số tiền')} className="p-1 text-blue-500 hover:text-blue-700"><HiClipboardCopy size={14} /></button>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-blue-600">Nội dung CK:</span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono text-blue-900 text-xs">{getTransferDesc(payBill)}</span>
                    <button onClick={() => copyToClipboard(getTransferDesc(payBill), 'nội dung CK')} className="p-1 text-blue-500 hover:text-blue-700"><HiClipboardCopy size={14} /></button>
                  </div>
                </div>
              </div>
            )}

            {/* Proof image upload */}
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-2">Ảnh chuyển khoản</p>

              {/* File upload */}
              <label className="block cursor-pointer">
                <div className={`border-2 border-dashed rounded-2xl p-4 text-center transition-colors ${
                  proofPreview ? 'border-green-300 bg-green-50' : 'border-slate-300 hover:border-blue-400 hover:bg-blue-50'
                }`}>
                  {proofPreview ? (
                    <div className="space-y-2">
                      <img src={proofPreview} alt="Preview" className="max-h-40 mx-auto rounded-lg" />
                      <p className="text-xs text-green-700 font-medium">{proofFile?.name}</p>
                      <p className="text-xs text-slate-400">Bấm để chọn ảnh khác</p>
                    </div>
                  ) : (
                    <div className="py-3">
                      <div className="text-3xl mb-1">📷</div>
                      <p className="text-sm font-medium text-slate-600">Chọn ảnh từ thiết bị</p>
                      <p className="text-xs text-slate-400 mt-0.5">JPG, PNG, WEBP — tối đa 5MB</p>
                    </div>
                  )}
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
              </label>

              {/* Or paste URL */}
              {!proofFile && (
                <div className="mt-2">
                  <p className="text-xs text-slate-400 text-center my-1.5">hoặc dán link</p>
                  <input
                    value={proofImage} onChange={(e) => setProofImage(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="https://..."
                  />
                </div>
              )}
            </div>

            {/* CONFIRM BUTTON — prominent, always visible */}
            <button
              onClick={handlePay}
              disabled={submitting}
              className="w-full py-3.5 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white font-bold rounded-2xl text-base transition-all active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-green-600/20"
            >
              <HiCheckCircle size={20} />
              {uploading ? 'Đang tải ảnh lên...' : submitting ? 'Đang xử lý...' : 'Tôi đã chuyển khoản xong'}
            </button>
            <p className="text-xs text-slate-400 text-center">Chủ trọ sẽ kiểm tra và xác nhận thanh toán của bạn</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
