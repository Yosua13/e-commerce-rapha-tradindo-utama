import React from 'react';
import { X, Printer, CheckCircle2, Lock, Truck, Building2, Download } from 'lucide-react';
import { Order } from '../../types';
import { formatRupiah } from '../../utils/ecommerceRules';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, onClose }) => {
  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div 
        className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-3xl w-full overflow-hidden flex flex-col max-h-[95vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Control Bar (Non-print) */}
        <div className="px-5 py-3 bg-slate-800 text-white flex items-center justify-between text-xs print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold">Invoice Resmi &amp; Faktur Penjualan</span>
            <span className="font-mono text-slate-300">({order.orderNumber})</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0F3D75] hover:bg-blue-800 text-white font-medium"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-slate-700 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Official Invoice Body */}
        <div id="printable-invoice" className="p-6 sm:p-8 overflow-y-auto font-sans text-slate-800 text-xs space-y-6">
          {/* Company Letterhead */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b-2 border-[#0F3D75] pb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded bg-[#0F3D75] flex items-center justify-center text-white font-black text-base">
                  R
                </div>
                <h1 className="text-lg font-black text-[#0F3D75] tracking-tight">
                  PT RAPHA TRADINDO UTAMA
                </h1>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 max-w-md">
                Kawasan Industri Pulogadung Blok III B No. 15, Jakarta Timur 13920<br />
                NPWP: 01.982.441.2-005.000 · Telp: (021) 460-9988 · Email: sales@raphatradindo.co.id
              </p>
            </div>

            <div className="text-left sm:text-right space-y-1">
              <span className="inline-block px-2.5 py-1 rounded font-bold text-xs bg-slate-100 text-slate-800">
                FAKTUR INVOICE RESMI
              </span>
              <div className="font-mono font-bold text-sm text-[#0F3D75]">
                {order.orderNumber}
              </div>
              <div className="text-[11px] text-slate-500">
                Tanggal: {order.createdAt}
              </div>
              <div className="text-[11px] text-slate-500">
                Status: <strong className="text-emerald-700">{order.paymentStatus}</strong>
              </div>
            </div>
          </div>

          {/* Billing & Locked Delivery Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Ditagihkan Kepada:
              </span>
              <div className="font-bold text-slate-900 text-xs">
                {order.customerName}
              </div>
              {order.companyName && (
                <div className="text-slate-700 flex items-center gap-1 text-[11px]">
                  <Building2 className="w-3 h-3 text-[#0F3D75]" />
                  <span>{order.companyName}</span>
                </div>
              )}
              <div className="text-slate-500 text-[11px]">Email: {order.customerEmail}</div>
              <div className="text-slate-500 text-[11px]">HP: {order.customerPhone}</div>
              <div className="mt-1">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-100/70 text-[#0F3D75]">
                  {order.userRole === 'BUSINESS_CUSTOMER' ? 'Akun Pelanggan Bisnis (B2B)' : 'Akun Reguler'}
                </span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1 flex items-center gap-1">
                <Lock className="w-3 h-3 text-amber-600" />
                Alamat Pengiriman Terkunci (Immutable Delivery):
              </span>
              <div className="text-slate-800 font-medium">
                {order.shippingAddress.streetAddress}
              </div>
              <div className="text-slate-600 text-[11px]">
                Kec. {order.shippingAddress.district}, {order.shippingAddress.city}
              </div>
              <div className="text-slate-600 text-[11px]">
                {order.shippingAddress.province} - {order.shippingAddress.postalCode}
              </div>
              <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1.5 font-mono">
                <Truck className="w-3 h-3 text-[#0F3D75]" />
                <span>Kargo: {order.courierName} ({order.cargoTrackingNumber})</span>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-[#0F3D75] text-white text-[11px]">
                <tr>
                  <th className="px-3 py-2 w-12 text-center">No</th>
                  <th className="px-3 py-2">Nama Barang &amp; Spesifikasi</th>
                  <th className="px-3 py-2 text-right">Berat</th>
                  <th className="px-3 py-2 text-right">Harga Satuan</th>
                  <th className="px-3 py-2 text-center">Qty</th>
                  <th className="px-3 py-2 text-right">Total (IDR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {order.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="px-3 py-2.5 text-center text-slate-500 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-mono font-bold text-[#0F3D75] block text-[11px]">
                        {item.sku}
                      </span>
                      <span className="font-medium text-slate-900">{item.name}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                      {item.unitWeightKg * item.quantity} kg
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-800">
                      {formatRupiah(item.unitPrice)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-900">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Tax Calculation */}
          <div className="flex justify-end">
            <div className="w-full sm:w-72 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Barang:</span>
                <span className="font-mono font-medium">{formatRupiah(order.subtotal)}</span>
              </div>
              {order.b2bDiscount > 0 && (
                <div className="flex justify-between text-blue-700 font-semibold">
                  <span>Diskon B2B (8%):</span>
                  <span className="font-mono">-{formatRupiah(order.b2bDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>PPN 11% (Elektronik):</span>
                <span className="font-mono font-medium">{formatRupiah(order.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Ongkos Kirim Kargo ({order.totalWeightKg} kg):</span>
                <span className="font-mono font-medium">{formatRupiah(order.shippingCost)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t-2 border-slate-300">
                <span>Grand Total Tagihan:</span>
                <span className="text-[#C81E1E] font-mono">{formatRupiah(order.grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Terms & Bank Info Footnote */}
          <div className="border-t border-slate-200 pt-4 text-[11px] text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">Ketentuan Faktur &amp; Pengiriman:</p>
            <p>1. Sesuai sistem pesanan modul industrial PT Rapha Tradindo Utama, alamat yang sudah dikunci tidak dapat diubah (No Cancellation).</p>
            <p>2. Ekspedisi kargo akan memverifikasi packing kayu / pallet saat serah terima gudang.</p>
            <p>3. Faktur ini sah dan diproses melalui sistem otomatis berbasis Redis &amp; PostgreSQL.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
