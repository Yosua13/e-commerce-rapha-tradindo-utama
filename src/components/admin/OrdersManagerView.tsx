import React, { useState } from 'react';
import { 
  FileText, 
  CheckCircle, 
  Clock, 
  Truck, 
  Search, 
  CreditCard, 
  ExternalLink,
  ShieldAlert,
  Send
} from 'lucide-react';
import { Order, OrderStatus } from '../../types';
import { formatRupiah } from '../../utils/ecommerceRules';

interface OrdersManagerViewProps {
  orders: Order[];
  onApprovePayment: (orderId: string) => void;
  onUpdateTrackingNumber: (orderId: string, trackingNumber: string) => void;
  onViewInvoice: (order: Order) => void;
}

export const OrdersManagerView: React.FC<OrdersManagerViewProps> = ({
  orders,
  onApprovePayment,
  onUpdateTrackingNumber,
  onViewInvoice,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AWAITING_APPROVAL' | 'PROCESSING' | 'SHIPPED_CARGO'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selected order for transfer proof verification modal
  const [verifyingOrder, setVerifyingOrder] = useState<Order | null>(null);
  
  // Tracking modal
  const [trackingModalOrder, setTrackingModalOrder] = useState<Order | null>(null);
  const [trackingInput, setTrackingInput] = useState('');

  const filteredOrders = orders.filter((o) => {
    const matchesSearch = 
      o.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (o.companyName && o.companyName.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;

    if (statusFilter === 'AWAITING_APPROVAL') return o.orderStatus === 'AWAITING_APPROVAL';
    if (statusFilter === 'PROCESSING') return o.orderStatus === 'PROCESSING';
    if (statusFilter === 'SHIPPED_CARGO') return o.orderStatus === 'SHIPPED_CARGO';

    return true;
  });

  const handleOpenTrackingModal = (order: Order) => {
    setTrackingModalOrder(order);
    setTrackingInput(order.cargoTrackingNumber || `BRK-${Math.floor(100000 + Math.random() * 900000)}`);
  };

  const handleSaveTracking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingModalOrder) return;
    onUpdateTrackingNumber(trackingModalOrder.id, trackingInput);
    setTrackingModalOrder(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              statusFilter === 'ALL'
                ? 'bg-[#0F3D75] text-white'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Semua Pesanan ({orders.length})
          </button>
          <button
            onClick={() => setStatusFilter('AWAITING_APPROVAL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              statusFilter === 'AWAITING_APPROVAL'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Verifikasi Transfer Bank &gt; 10 Juta</span>
          </button>
          <button
            onClick={() => setStatusFilter('SHIPPED_CARGO')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              statusFilter === 'SHIPPED_CARGO'
                ? 'bg-[#0F3D75] text-white'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Dikirim Kargo
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari No Invoice / Pelanggan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F3D75]"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px]">
              <tr>
                <th className="px-3.5 py-2.5">No. Invoice &amp; Waktu</th>
                <th className="px-3.5 py-2.5">Pelanggan / Perusahaan</th>
                <th className="px-3.5 py-2.5">SKU &amp; Kargo</th>
                <th className="px-3.5 py-2.5 text-right">Grand Total Tagihan</th>
                <th className="px-3.5 py-2.5 text-center">Status Pembayaran</th>
                <th className="px-3.5 py-2.5 text-center">Status Kargo</th>
                <th className="px-3.5 py-2.5 text-center">Aksi Dokumen &amp; Resi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-3.5 py-3">
                    <span className="font-mono font-bold text-[#0F3D75] block">
                      {ord.orderNumber}
                    </span>
                    <span className="text-[11px] text-slate-400">{ord.createdAt}</span>
                  </td>

                  <td className="px-3.5 py-3">
                    <div className="font-semibold text-slate-900">{ord.customerName}</div>
                    {ord.companyName && (
                      <div className="text-[11px] text-slate-500">{ord.companyName}</div>
                    )}
                    <span className="text-[10px] font-medium text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200 inline-block mt-0.5">
                      {ord.userRole === 'BUSINESS_CUSTOMER' ? 'B2B Corporate' : 'Reguler'}
                    </span>
                  </td>

                  <td className="px-3.5 py-3">
                    <div className="font-medium text-slate-800">
                      {ord.items.length} Macam Barang ({ord.totalWeightKg} kg)
                    </div>
                    <div className="text-[11px] text-slate-500">{ord.courierName}</div>
                  </td>

                  <td className="px-3.5 py-3 text-right font-mono font-bold text-slate-900">
                    <span className={ord.grandTotal > 10000000 ? 'text-[#C81E1E]' : ''}>
                      {formatRupiah(ord.grandTotal)}
                    </span>
                  </td>

                  <td className="px-3.5 py-3 text-center">
                    {ord.paymentStatus === 'AWAITING_VERIFICATION' ? (
                      <button
                        onClick={() => setVerifyingOrder(ord)}
                        className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 flex items-center gap-1 mx-auto animate-pulse"
                      >
                        <ShieldAlert className="w-3 h-3 text-amber-700" />
                        <span>Verifikasi Bukti</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        <CheckCircle className="w-3 h-3" />
                        Lunas
                      </span>
                    )}
                  </td>

                  <td className="px-3.5 py-3 text-center">
                    <div className="space-y-0.5">
                      <span className="inline-block text-[11px] font-medium text-slate-700">
                        {ord.orderStatus === 'SHIPPED_CARGO' ? 'Dalam Pengiriman' : ord.orderStatus}
                      </span>
                      {ord.cargoTrackingNumber && (
                        <span className="block font-mono text-[10px] text-blue-600">
                          {ord.cargoTrackingNumber}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-3.5 py-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => onViewInvoice(ord)}
                        className="p-1.5 rounded bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#0F3D75]"
                        title="Buka / Cetak Invoice Resmi"
                      >
                        <FileText className="w-4 h-4" />
                      </button>

                      {ord.orderStatus !== 'SHIPPED_CARGO' && (
                        <button
                          onClick={() => handleOpenTrackingModal(ord)}
                          className="px-2 py-1 rounded bg-[#0F3D75] hover:bg-blue-900 text-white font-semibold text-[11px] flex items-center gap-1"
                        >
                          <Truck className="w-3 h-3" />
                          <span>Input Resi</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transfer Proof Verification Dialog (for Orders > 10 Juta) */}
      {verifyingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div 
            className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Verifikasi Pembayaran Transfer Bank Resmi
                </h4>
                <p className="font-mono text-xs text-[#0F3D75]">
                  {verifyingOrder.orderNumber} · Tagihan: {formatRupiah(verifyingOrder.grandTotal)}
                </p>
              </div>
              <button
                onClick={() => setVerifyingOrder(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Nama Penyetor:</span>
                  <span className="font-bold text-slate-900">{verifyingOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Perusahaan:</span>
                  <span className="font-medium text-slate-800">{verifyingOrder.companyName || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Rekening Tujuan:</span>
                  <span className="font-bold text-blue-700">BCA PT RAPHA TRADINDO UTAMA (088-345-8899)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Nominal Transfer:</span>
                  <span className="font-mono font-bold text-[#C81E1E]">
                    {formatRupiah(verifyingOrder.grandTotal)}
                  </span>
                </div>
              </div>

              {/* Bukti Setor Image Preview */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Bukti Slip Transfer / M-Banking Klien:
                </label>
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 p-2 text-center">
                  <img
                    src={verifyingOrder.paymentProofUrl || 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80'}
                    alt="Bukti Transfer"
                    className="max-h-56 mx-auto rounded object-contain"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">
                    Diverifikasi terhadap Rekening Koran Perusahaan
                  </span>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVerifyingOrder(null)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApprovePayment(verifyingOrder.id);
                    setVerifyingOrder(null);
                  }}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded flex items-center gap-1.5 shadow-sm"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Setujui Pembayaran &amp; Terbitkan Invoice</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Input Resi Tracking Modal */}
      {trackingModalOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div 
            className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-sm w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Input Nomor Resi Kargo
                </h4>
                <p className="font-mono text-xs text-[#0F3D75]">
                  {trackingModalOrder.orderNumber}
                </p>
              </div>
              <button
                onClick={() => setTrackingModalOrder(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTracking} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Ekspedisi Kargo:
                </label>
                <input
                  type="text"
                  disabled
                  value={trackingModalOrder.courierName}
                  className="w-full px-3 py-1.5 border border-slate-200 bg-slate-100 rounded text-slate-700 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Nomor Resi / Surat Jalan Pengiriman:
                </label>
                <input
                  type="text"
                  required
                  value={trackingInput}
                  onChange={(e) => setTrackingInput(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-bold text-slate-900 focus:outline-none focus:border-[#0F3D75]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTrackingModalOrder(null)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#0F3D75] hover:bg-blue-900 text-white font-semibold rounded"
                >
                  Simpan &amp; Ubah ke Dikirim
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
