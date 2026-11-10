import React, { useState } from 'react';
import { 
  Boxes, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Plus, 
  Minus, 
  History, 
  Search, 
  Filter, 
  RotateCcw,
  DollarSign
} from 'lucide-react';
import { Product, StockLog, StockReason } from '../../types';
import { formatRupiah, getStockStatus } from '../../utils/ecommerceRules';

interface StockManagementViewProps {
  products: Product[];
  stockLogs: StockLog[];
  onAdjustStock: (productId: string, delta: number, reason: StockReason, notes: string) => void;
  onOpenProductForm?: (product: Product | null, mode: 'ADD' | 'EDIT' | 'STOCK_AUDIT') => void;
}

export const StockManagementView: React.FC<StockManagementViewProps> = ({
  products,
  stockLogs,
  onAdjustStock,
  onOpenProductForm,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'HEALTHY' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('ALL');
  const [selectedProductForModal, setSelectedProductForModal] = useState<Product | null>(null);
  const [modalDelta, setModalDelta] = useState<number>(10);
  const [modalReason, setModalReason] = useState<StockReason>('RESTOCK');
  const [modalNotes, setModalNotes] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'INVENTORY' | 'AUDIT_LOGS'>('INVENTORY');

  // KPI Calculations
  const totalSKUs = products.length;
  const outOfStockCount = products.filter((p) => p.stock <= 0).length;
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= p.minStockAlert).length;
  const healthyCount = products.filter((p) => p.stock > p.minStockAlert).length;

  const totalAssetValuation = products.reduce((sum, p) => {
    return sum + (p.is_price_visible ? p.price * p.stock : 10000000 * p.stock);
  }, 0);

  // Filtered products
  const filteredProducts = products.filter((p) => {
    const matchesSearch = 
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.brand.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === 'OUT_OF_STOCK') return p.stock <= 0;
    if (statusFilter === 'LOW_STOCK') return p.stock > 0 && p.stock <= p.minStockAlert;
    if (statusFilter === 'HEALTHY') return p.stock > p.minStockAlert;

    return true;
  });

  const handleOpenAdjustModal = (product: Product, defaultDelta: number = 5, reason: StockReason = 'RESTOCK') => {
    setSelectedProductForModal(product);
    setModalDelta(defaultDelta);
    setModalReason(reason);
    setModalNotes(reason === 'RESTOCK' ? 'Penerimaan stok dari supplier resmi' : 'Penyesuaian audit fisik gudang');
  };

  const handleConfirmAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductForModal) return;
    onAdjustStock(selectedProductForModal.id, modalDelta, modalReason, modalNotes);
    setSelectedProductForModal(null);
  };

  return (
    <div className="space-y-6">
      {/* 5 KPI Stat Cards (PrestaShop Style, Simplified) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Total SKU Aktif</span>
            <Boxes className="w-4 h-4 text-[#0F3D75]" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">{totalSKUs}</div>
          <span className="text-[10px] text-slate-400">Katalog Industrial</span>
        </div>

        <div 
          onClick={() => setStatusFilter(statusFilter === 'HEALTHY' ? 'ALL' : 'HEALTHY')}
          className={`bg-white p-3.5 rounded-lg border cursor-pointer transition-all ${
            statusFilter === 'HEALTHY' ? 'border-emerald-500 ring-1 ring-emerald-500 bg-emerald-50/20' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-700 text-xs">
            <span>Stok Aman (&gt; 10)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-emerald-700">{healthyCount}</div>
          <span className="text-[10px] text-emerald-600">Operasional Normal</span>
        </div>

        <div 
          onClick={() => setStatusFilter(statusFilter === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK')}
          className={`bg-white p-3.5 rounded-lg border cursor-pointer transition-all ${
            statusFilter === 'LOW_STOCK' ? 'border-amber-500 ring-1 ring-amber-500 bg-amber-50/20' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-amber-700 text-xs">
            <span>Stok Menipis</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-amber-700">{lowStockCount}</div>
          <span className="text-[10px] text-amber-600">Perlu Reorder PO</span>
        </div>

        <div 
          onClick={() => setStatusFilter(statusFilter === 'OUT_OF_STOCK' ? 'ALL' : 'OUT_OF_STOCK')}
          className={`bg-white p-3.5 rounded-lg border cursor-pointer transition-all ${
            statusFilter === 'OUT_OF_STOCK' ? 'border-red-500 ring-1 ring-red-500 bg-red-50/20' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-red-700 text-xs">
            <span>Stok Habis (0)</span>
            <XCircle className="w-4 h-4 text-red-600" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-red-700">{outOfStockCount}</div>
          <span className="text-[10px] text-red-600">Harus Segera Restok</span>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Valuasi Aset Stok</span>
            <DollarSign className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-sm font-bold font-mono text-[#0F3D75] truncate">
            {formatRupiah(totalAssetValuation)}
          </div>
          <span className="text-[10px] text-slate-400">Nilai Buku Gudang</span>
        </div>
      </div>

      {/* Subtab Toggle (Daftar Stok vs Audit Log Riwayat) */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSubTab('INVENTORY')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeSubTab === 'INVENTORY'
                ? 'bg-[#0F3D75] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Manajemen Stok Real-Time ({filteredProducts.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('AUDIT_LOGS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeSubTab === 'AUDIT_LOGS'
                ? 'bg-[#0F3D75] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Riwayat Audit Log ({stockLogs.length})</span>
          </button>
        </div>

        {activeSubTab === 'INVENTORY' && (
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari SKU / Nama Barang..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F3D75] w-48 sm:w-64"
              />
            </div>
            {statusFilter !== 'ALL' && (
              <button
                onClick={() => setStatusFilter('ALL')}
                className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}

            {onOpenProductForm && (
              <button
                type="button"
                onClick={() => onOpenProductForm(null, 'ADD')}
                className="px-3 py-1 bg-[#C81E1E] hover:bg-[#991B1B] text-white rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Produk</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* View 1: Inventory Table with Intuitive Actions */}
      {activeSubTab === 'INVENTORY' ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px]">
                <tr>
                  <th className="px-3.5 py-2.5">Kode SKU</th>
                  <th className="px-3.5 py-2.5">Nama Produk &amp; Brand</th>
                  <th className="px-3.5 py-2.5">Kategori</th>
                  <th className="px-3.5 py-2.5 text-right">Berat (kg)</th>
                  <th className="px-3.5 py-2.5 text-right">Harga Satuan</th>
                  <th className="px-3.5 py-2.5 text-center">Status Stok</th>
                  <th className="px-3.5 py-2.5 text-center">Tingkat Stok</th>
                  <th className="px-3.5 py-2.5 text-center w-52">Aksi Cepat (+ / -)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const stockStatus = getStockStatus(p.stock, p.minStockAlert);
                  const stockPercent = Math.min(100, Math.round((p.stock / 50) * 100));

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3.5 py-3 font-mono font-bold text-[#0F3D75]">
                        {p.sku}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-900 line-clamp-1">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.brand} · Asal: {p.origin}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-slate-600">
                        {p.categoryName}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono text-slate-700">
                        {p.weightKg} kg
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-semibold text-slate-900">
                        {p.is_price_visible ? formatRupiah(p.price) : 'Call for Price'}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${stockStatus.badgeClass}`}>
                          {stockStatus.label}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <div className="w-24 mx-auto space-y-1">
                          <div className="flex justify-between text-[10px] font-mono text-slate-500">
                            <span>{p.stock} unit</span>
                            <span>Min {p.minStockAlert}</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div 
                              className={`h-full ${
                                p.stock <= 0 
                                  ? 'bg-red-500' 
                                  : p.stock <= p.minStockAlert 
                                  ? 'bg-amber-500' 
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.max(5, stockPercent)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => onAdjustStock(p.id, -1, 'SALES_DEDUCTION', 'Penyesuaian pengurangan manual -1')}
                            disabled={p.stock <= 0}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-30"
                            title="Kurang 1"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onAdjustStock(p.id, 1, 'RESTOCK', 'Penambahan stok cepat +1')}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title="Tambah 1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onAdjustStock(p.id, 10, 'RESTOCK', 'Restok cepat +10')}
                            className="px-1.5 py-1 rounded bg-blue-50 text-[#0F3D75] hover:bg-blue-100 font-mono font-bold text-[11px]"
                            title="Tambah 10 Unit"
                          >
                            +10
                          </button>
                          <button
                            onClick={() => {
                              if (onOpenProductForm) {
                                onOpenProductForm(p, 'STOCK_AUDIT');
                              } else {
                                handleOpenAdjustModal(p, 20, 'RESTOCK');
                              }
                            }}
                            className="px-2.5 py-1 rounded bg-[#0F3D75] hover:bg-blue-900 text-white font-semibold text-[11px] cursor-pointer"
                          >
                            Audit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* View 2: Audit History Logs */
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
            Audit Trail Pergerakan &amp; Penyesuaian Stok (Anti-Selisih)
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-500 font-medium uppercase text-[10px]">
              <tr>
                <th className="px-3.5 py-2">Waktu Audit</th>
                <th className="px-3.5 py-2">Kode SKU</th>
                <th className="px-3.5 py-2">Nama Barang</th>
                <th className="px-3.5 py-2 text-center">Perubahan (Delta)</th>
                <th className="px-3.5 py-2 text-center">Stok Baru</th>
                <th className="px-3.5 py-2">Alasan &amp; Bukti Audit</th>
                <th className="px-3.5 py-2">Penanggung Jawab</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stockLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/50">
                  <td className="px-3.5 py-2.5 font-mono text-slate-500">{log.timestamp}</td>
                  <td className="px-3.5 py-2.5 font-mono font-bold text-[#0F3D75]">{log.sku}</td>
                  <td className="px-3.5 py-2.5 font-medium text-slate-800">{log.productName}</td>
                  <td className="px-3.5 py-2.5 text-center font-mono font-bold">
                    <span className={log.delta > 0 ? 'text-emerald-600' : 'text-red-600'}>
                      {log.delta > 0 ? `+${log.delta}` : log.delta}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-center font-mono font-semibold text-slate-900">
                    {log.newStock}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-600">
                    <span className="font-semibold text-slate-800 mr-1">[{log.reason}]</span>
                    {log.notes}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-500">{log.performedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {selectedProductForModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div 
            className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Penyesuaian Stok (Audit Gudang)
                </h4>
                <p className="font-mono text-xs text-[#0F3D75]">
                  {selectedProductForModal.sku} · Stok Sekarang: {selectedProductForModal.stock} unit
                </p>
              </div>
              <button
                onClick={() => setSelectedProductForModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmAdjust} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Jumlah Perubahan (+ untuk tambah, - untuk kurangi):
                </label>
                <input
                  type="number"
                  required
                  value={modalDelta}
                  onChange={(e) => setModalDelta(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-bold text-slate-900"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Estimasi Stok Baru:{' '}
                  <strong className="text-slate-900">
                    {Math.max(0, selectedProductForModal.stock + modalDelta)} unit
                  </strong>
                </span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Alasan Perubahan Stok:
                </label>
                <select
                  value={modalReason}
                  onChange={(e) => setModalReason(e.target.value as StockReason)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white text-slate-800"
                >
                  <option value="RESTOCK">Penerimaan Barang Supplier (Restock)</option>
                  <option value="AUDIT_CORRECTION">Koreksi Opname Fisik Gudang (Stock Opname)</option>
                  <option value="DAMAGED">Barang Rusak / Reject Kualitas</option>
                  <option value="RETURN">Retur dari Pelanggan Proyek</option>
                  <option value="SALES_DEDUCTION">Pengeluaran Khusus Proyek</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Catatan Nomor DO / Surat Jalan:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: DO-2026/02/KITZ/88"
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-slate-800"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedProductForModal(null)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#0F3D75] hover:bg-blue-900 text-white font-semibold rounded"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
