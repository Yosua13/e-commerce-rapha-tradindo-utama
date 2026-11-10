import React, { useState } from 'react';
import { 
  PackagePlus, 
  Edit3, 
  Trash2, 
  FileSpreadsheet, 
  Download, 
  Upload, 
  Search, 
  Check, 
  MessageSquare,
  Sparkles
} from 'lucide-react';
import { Product, Category } from '../../types';
import { formatRupiah } from '../../utils/ecommerceRules';
import { parseCatalogCsvToProducts, serializeProductsToCsv } from '../../utils/adminAndProfileOps';

interface CatalogManagerViewProps {
  products: Product[];
  categories: Category[];
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onOpenProductForm?: (product: Product | null, mode: 'ADD' | 'EDIT' | 'STOCK_AUDIT') => void;
}

export const CatalogManagerView: React.FC<CatalogManagerViewProps> = ({
  products,
  categories,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onOpenProductForm,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddMode, setIsAddMode] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvContent, setCsvContent] = useState('');

  // Form state
  const [formSku, setFormSku] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState(categories[1]?.id || 'cat-pompa-katup');
  const [formPrice, setFormPrice] = useState<number>(1500000);
  const [formIsPriceVisible, setFormIsPriceVisible] = useState(true);
  const [formStock, setFormStock] = useState<number>(20);
  const [formWeight, setFormWeight] = useState<number>(5.0);
  const [formBrand, setFormBrand] = useState('Rapha Precision');
  const [formOrigin, setFormOrigin] = useState('Indonesia');
  const [formDescription, setFormDescription] = useState('');
  const [formSpecKey, setFormSpecKey] = useState('Material');
  const [formSpecVal, setFormSpecVal] = useState('Stainless Steel 316');

  const filtered = products.filter(
    (p) =>
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.brand.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleOpenAdd = () => {
    setIsAddMode(true);
    setEditingProduct(null);
    setFormSku(`RTU-IND-${Math.floor(100 + Math.random() * 900)}`);
    setFormName('');
    setFormPrice(1200000);
    setFormIsPriceVisible(true);
    setFormStock(25);
    setFormWeight(4.5);
    setFormBrand('Rapha Engineering');
    setFormOrigin('Jepang');
    setFormDescription('Komponen teknis industrial terstandarisasi untuk pabrikasi berkecepatan tinggi.');
  };

  const handleOpenEdit = (p: Product) => {
    setIsAddMode(false);
    setEditingProduct(p);
    setFormSku(p.sku);
    setFormName(p.name);
    setFormCategory(p.categoryId);
    setFormPrice(p.price);
    setFormIsPriceVisible(p.is_price_visible);
    setFormStock(p.stock);
    setFormWeight(p.weightKg);
    setFormBrand(p.brand);
    setFormOrigin(p.origin);
    setFormDescription(p.description);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const catObj = categories.find((c) => c.id === formCategory) || categories[1];

    const productPayload: Product = {
      id: isAddMode ? `prod-${Date.now()}` : editingProduct!.id,
      sku: formSku,
      name: formName,
      slug: formName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      categoryId: catObj.id,
      categoryName: catObj.name,
      price: formPrice,
      is_price_visible: formIsPriceVisible,
      stock: formStock,
      minStockAlert: 10,
      weightKg: formWeight,
      brand: formBrand,
      origin: formOrigin,
      description: formDescription,
      specs: [
        { label: formSpecKey || 'Material', value: formSpecVal || 'High Grade Industrial' },
        { label: 'Standar Teknis', value: 'ISO 9001 / JIS Standard' },
      ],
      imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
      hoverImageUrl: 'https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?auto=format&fit=crop&w=600&q=80',
      images: [
        'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?auto=format&fit=crop&w=600&q=80'
      ],
      totalSold: isAddMode ? 0 : editingProduct!.totalSold,
      rating: isAddMode ? 4.9 : editingProduct!.rating,
      reviewCount: isAddMode ? 12 : editingProduct!.reviewCount,
      bundles: isAddMode ? [
        {
          id: `bun-${Date.now()}-1`,
          name: 'Paket Standar Unit',
          description: 'Unit barang siap pakai dengan kelengkapan standar pabrik.',
          price: formPrice,
          weightKg: formWeight,
          stock: formStock,
          includes: ['1x Unit Utama', 'Buku Petunjuk & Garansi Resmi'],
        }
      ] : editingProduct!.bundles,
      reviews: isAddMode ? [] : editingProduct!.reviews,
      createdAt: isAddMode ? new Date().toISOString().substring(0, 10) : editingProduct!.createdAt,
    };

    if (isAddMode) {
      onAddProduct(productPayload);
    } else {
      onUpdateProduct(productPayload);
    }

    setEditingProduct(null);
    setIsAddMode(false);
  };

  const handleExportCsv = () => {
    const csvString = serializeProductsToCsv(products);
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'katalog_produk_rapha_industrial.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (onOpenProductForm) {
                onOpenProductForm(null, 'ADD');
              } else {
                handleOpenAdd();
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F3D75] hover:bg-blue-900 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>Tambah Produk Baru</span>
          </button>

          <button
            onClick={() => setShowCsvModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Bulk Import CSV (600+ SKU)</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari SKU / Nama Katalog..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F3D75]"
          />
        </div>
      </div>

      {/* Catalog Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">
            Daftar Katalog Produk Industri (Auto-Sync Redis Cache-Aside)
          </span>
          <span className="text-[11px] text-slate-500 font-mono">
            {filtered.length} Produk Ditampilkan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-semibold">
              <tr>
                <th className="px-3.5 py-2.5">Kode SKU</th>
                <th className="px-3.5 py-2.5">Nama Produk</th>
                <th className="px-3.5 py-2.5">Kategori</th>
                <th className="px-3.5 py-2.5 text-right">Berat Kargo</th>
                <th className="px-3.5 py-2.5 text-right">Harga Katalog</th>
                <th className="px-3.5 py-2.5 text-center">Mode Transaksi</th>
                <th className="px-3.5 py-2.5 text-center">Stok</th>
                <th className="px-3.5 py-2.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60">
                  <td className="px-3.5 py-3 font-mono font-bold text-[#0F3D75]">{p.sku}</td>
                  <td className="px-3.5 py-3">
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    <div className="text-[11px] text-slate-400">{p.brand} · {p.origin}</div>
                  </td>
                  <td className="px-3.5 py-3 text-slate-600">{p.categoryName}</td>
                  <td className="px-3.5 py-3 text-right font-mono text-slate-700">{p.weightKg} kg</td>
                  <td className="px-3.5 py-3 text-right font-mono font-bold text-slate-900">
                    {p.is_price_visible ? formatRupiah(p.price) : 'Call for Price'}
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    {p.is_price_visible ? (
                      <span className="inline-block text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        Harga Rupiah Langsung
                      </span>
                    ) : (
                      <span className="inline-block text-[10px] font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                        Inquiry WhatsApp (CFP)
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-3 text-center font-mono font-bold text-slate-900">
                    {p.stock}
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => {
                          if (onOpenProductForm) {
                            onOpenProductForm(p, 'EDIT');
                          } else {
                            handleOpenEdit(p);
                          }
                        }}
                        className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        title="Edit Produk"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteProduct(p.id)}
                        className="p-1 rounded bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600"
                        title="Hapus Produk"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {(isAddMode || editingProduct) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div 
            className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  {isAddMode ? 'Tambah Produk Baru ke Katalog' : `Edit Produk (${editingProduct?.sku})`}
                </h4>
                <p className="text-[11px] text-slate-500">
                  Data otomatis memicu Invalidation Redis Cache catalog:product:{'{slug}'}
                </p>
              </div>
              <button
                onClick={() => {
                  setIsAddMode(false);
                  setEditingProduct(null);
                }}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Kode SKU *</label>
                  <input
                    type="text"
                    required
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-bold text-[#0F3D75]"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Kategori *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white text-slate-800"
                  >
                    {categories.filter((c) => c.id !== 'cat-all').map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">Nama Produk Industrial *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-slate-900"
                  />
                </div>

                {/* Dual Pricing Mode Toggle */}
                <div className="sm:col-span-2 bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-900">
                    <input
                      type="checkbox"
                      checked={formIsPriceVisible}
                      onChange={(e) => setFormIsPriceVisible(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F3D75] focus:ring-[#0F3D75] w-4 h-4"
                    />
                    <span>Harga Rupiah Ditampilkan (Mode 1: Transaksi Langsung &amp; Keranjang)</span>
                  </label>
                  <p className="text-[11px] text-slate-500 pl-6">
                    {formIsPriceVisible
                      ? 'Produk akan menampilkan harga Rupiah dan tombol Merah "Tambah ke Keranjang".'
                      : 'Produk akan menyembunyikan harga dan menampilkan tombol Hijau "Pesan via WhatsApp (Call for Price)".'}
                  </p>
                </div>

                {formIsPriceVisible && (
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Harga Satuan (IDR) *</label>
                    <input
                      type="number"
                      required={formIsPriceVisible}
                      value={formPrice}
                      onChange={(e) => setFormPrice(parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-bold text-[#C81E1E]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Stok Tersedia (Unit) *</label>
                  <input
                    type="number"
                    required
                    value={formStock}
                    onChange={(e) => setFormStock(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Bobot Kargo (kg) *</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={formWeight}
                    onChange={(e) => setFormWeight(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Merek / Brand *</label>
                  <input
                    type="text"
                    required
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Negara Asal</label>
                  <input
                    type="text"
                    value={formOrigin}
                    onChange={(e) => setFormOrigin(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">Deskripsi Teknis</label>
                  <textarea
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-slate-800"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddMode(false);
                    setEditingProduct(null);
                  }}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#0F3D75] hover:bg-blue-900 text-white font-semibold rounded"
                >
                  {isAddMode ? 'Simpan ke Katalog' : 'Perbarui Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Simulator */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div 
            className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-xl w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Bulk Import Produk CSV (600+ SKU Industrial)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Unggah atau tempel feed data produk massal
                </p>
              </div>
              <button
                onClick={() => setShowCsvModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600">
                Format kolom: <code>SKU, Nama Produk, Kategori, Harga, HargaTampil, Stok, BeratKg, Brand</code>
              </p>
              <textarea
                rows={5}
                placeholder={`"RTU-VALV-990","Butterfly Valve Lug Type 4 Inch","Pompa & Katup Industri",2450000,true,15,8.2,"KITZ"\n"RTU-MTR-11KW","Motor Induksi 3 Phase 11kW 380V","Mekanikal & Transmisi",0,false,4,72.0,"Toshiba"`}
                value={csvContent}
                onChange={(e) => setCsvContent(e.target.value)}
                className="w-full p-2.5 font-mono text-xs border border-slate-300 rounded focus:outline-none focus:border-[#0F3D75]"
              />

              <div className="p-3 bg-blue-50 border border-blue-200 rounded text-[11px] text-[#0F3D75]">
                ✓ Validasi otomatis skema SKU unik &amp; perhitungan tonase kargo.
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCsvModal(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const importedProducts = parseCatalogCsvToProducts(csvContent, categories);
                    importedProducts.forEach((prod) => onAddProduct(prod));
                    setShowCsvModal(false);
                    setCsvContent('');
                  }}
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded"
                >
                  Proses Import Batch
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
