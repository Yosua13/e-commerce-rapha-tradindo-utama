import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  Boxes, 
  Image as ImageIcon, 
  Package, 
  Truck, 
  CheckCircle2, 
  AlertTriangle,
  History,
  Sparkles,
  Layers,
  FileText
} from 'lucide-react';
import { Product, ProductBundle, Category, StockReason, StockLog } from '../../types';
import { formatRupiah, validateAndAdjustStock } from '../../utils/ecommerceRules';

interface ProductFormPageProps {
  productToEdit: Product | null;
  mode: 'ADD' | 'EDIT' | 'STOCK_AUDIT';
  categories: Category[];
  stockLogs: StockLog[];
  onBackToAdmin: () => void;
  onSaveProduct: (product: Product, stockDelta?: number, reason?: StockReason, notes?: string) => void;
}

export const ProductFormPage: React.FC<ProductFormPageProps> = ({
  productToEdit,
  mode,
  categories,
  stockLogs,
  onBackToAdmin,
  onSaveProduct,
}) => {
  const isAdd = mode === 'ADD' || !productToEdit;

  // Basic Information
  const [sku, setSku] = useState(productToEdit?.sku || `RTU-${Math.floor(1000 + Math.random() * 9000)}`);
  const [name, setName] = useState(productToEdit?.name || '');
  const [categoryId, setCategoryId] = useState(productToEdit?.categoryId || categories[1]?.id || 'cat-pompa-katup');
  const [brand, setBrand] = useState(productToEdit?.brand || 'Rapha Industrial');
  const [origin, setOrigin] = useState(productToEdit?.origin || 'Indonesia');
  const [description, setDescription] = useState(
    productToEdit?.description || 'Unit komponen industri berstandar mutu tinggi untuk aplikasi manufaktur dan pabrik.'
  );

  // Pricing & Stock
  const [price, setPrice] = useState<number>(productToEdit?.price || 1250000);
  const [isPriceVisible, setIsPriceVisible] = useState<boolean>(productToEdit?.is_price_visible ?? true);
  const [stock, setStock] = useState<number>(productToEdit?.stock || 25);
  const [minStockAlert, setMinStockAlert] = useState<number>(productToEdit?.minStockAlert || 10);
  const [weightKg, setWeightKg] = useState<number>(productToEdit?.weightKg || 5.0);

  // Media
  const [imageUrl, setImageUrl] = useState(
    productToEdit?.imageUrl || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80'
  );
  const [hoverImageUrl, setHoverImageUrl] = useState(
    productToEdit?.hoverImageUrl || 'https://images.unsplash.com/photo-1581092215357-457224c67310?auto=format&fit=crop&w=600&q=80'
  );

  // Variations (Shopee Style)
  const [bundles, setBundles] = useState<ProductBundle[]>(
    productToEdit?.bundles && productToEdit.bundles.length > 0
      ? productToEdit.bundles
      : [
          {
            id: 'b-1',
            name: 'Standar Unit Satuan',
            imageUrl: productToEdit?.imageUrl || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=400&q=80',
            description: '1 Unit standar kemasan box original pabrikan.',
            price: productToEdit?.price || 1250000,
            weightKg: productToEdit?.weightKg || 5.0,
            stock: productToEdit?.stock || 25,
            includes: ['1x Unit Standar', 'Sertifikat Mutu'],
          },
          {
            id: 'b-2',
            name: 'Pro (+Aksesoris & Gasket)',
            imageUrl: 'https://images.unsplash.com/photo-1581092215357-457224c67310?auto=format&fit=crop&w=400&q=80',
            description: 'Paket lengkap siap pasang pada instalasi mesin.',
            price: (productToEdit?.price || 1250000) + 250000,
            weightKg: (productToEdit?.weightKg || 5.0) + 1.5,
            stock: 15,
            includes: ['1x Unit Standar', '1x Set Gasket Tahan Panas', '1x Pelumas Khusus'],
          },
        ]
  );

  // Specs (Label & Value pairs as in Product Detail)
  const [specs, setSpecs] = useState<Array<{ label: string; value: string }>>(
    productToEdit?.specs && productToEdit.specs.length > 0
      ? productToEdit.specs
      : [
          { label: 'Merek', value: brand },
          { label: 'Negara Asal', value: origin },
          { label: 'Masa Garansi', value: '12 Bulan Resmi Pabrik' },
          { label: 'Kondisi', value: '100% Baru & Segel' },
        ]
  );

  // Stock Audit Section State
  const [auditDelta, setAuditDelta] = useState<number>(0);
  const [auditReason, setAuditReason] = useState<StockReason>('PHYSICAL_COUNT');
  const [auditNotes, setAuditNotes] = useState('Stock opname fisik gudang PT Rapha Tradindo Utama');

  // Related Stock Logs
  const productStockLogs = stockLogs.filter((l) => l.productId === productToEdit?.id);

  // Handlers for Variations
  const handleAddBundle = () => {
    const newB: ProductBundle = {
      id: `b-${Date.now().toString().slice(-4)}`,
      name: 'Varian Baru',
      imageUrl,
      description: 'Deskripsi singkat variasi paket',
      price: price,
      weightKg: weightKg,
      stock: 10,
      includes: ['1x Unit Baru'],
    };
    setBundles([...bundles, newB]);
  };

  const handleUpdateBundle = (index: number, updated: Partial<ProductBundle>) => {
    setBundles((prev) =>
      prev.map((b, i) => (i === index ? { ...b, ...updated } : b))
    );
  };

  const handleDeleteBundle = (index: number) => {
    if (bundles.length <= 1) {
      alert('Minimal harus ada 1 variasi produk.');
      return;
    }
    setBundles(bundles.filter((_, i) => i !== index));
  };

  // Handlers for Specs
  const handleAddSpec = () => {
    setSpecs([...specs, { label: 'Spesifikasi Baru', value: '-' }]);
  };

  const handleUpdateSpec = (index: number, field: 'label' | 'value', text: string) => {
    setSpecs((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: text } : s))
    );
  };

  const handleDeleteSpec = (index: number) => {
    setSpecs(specs.filter((_, i) => i !== index));
  };

  // Submit Save
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !sku.trim()) {
      alert('Nama produk dan SKU wajib diisi.');
      return;
    }

    const selectedCategoryObj = categories.find((c) => c.id === categoryId) || categories[1];

    const finalProduct: Product = {
      id: productToEdit?.id || `prod-${Date.now().toString().slice(-6)}`,
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      categoryId,
      categoryName: selectedCategoryObj?.name || 'Komponen Industri',
      price: Number(price),
      is_price_visible: isPriceVisible,
      stock: Number(stock),
      minStockAlert: Number(minStockAlert),
      weightKg: Number(weightKg),
      brand: brand.trim(),
      origin: origin.trim(),
      description: description.trim(),
      specs,
      imageUrl,
      hoverImageUrl,
      images: [imageUrl, hoverImageUrl, ...bundles.map((b) => b.imageUrl || imageUrl)].filter(Boolean),
      totalSold: productToEdit?.totalSold || 0,
      rating: productToEdit?.rating || 5.0,
      reviewCount: productToEdit?.reviewCount || 0,
      bundles,
      reviews: productToEdit?.reviews || [],
      createdAt: productToEdit?.createdAt || new Date().toISOString().substring(0, 10),
    };

    onSaveProduct(
      finalProduct,
      auditDelta !== 0 ? auditDelta : undefined,
      auditDelta !== 0 ? auditReason : undefined,
      auditDelta !== 0 ? auditNotes : undefined
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-20">
      {/* Top Breadcrumb & Return Bar */}
      <div className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToAdmin}
            className="flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Portal Admin</span>
          </button>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Admin</span>
            <span>&gt;</span>
            <span className="text-blue-300 font-semibold">
              {isAdd ? 'Tambah Produk Baru' : mode === 'STOCK_AUDIT' ? 'Audit Stok Produk' : 'Edit Katalog Produk'}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6">
        <form onSubmit={handleSave} className="space-y-6">
          
          {/* Header Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <span className="w-2.5 h-6 bg-[#0F3D75] rounded-xs" />
                {isAdd ? 'Tambah Produk Baru (Shopee Style)' : `Audit & Manajemen Stok: ${sku}`}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Lengkapi spesifikasi, pilihan variasi, bobot kargo, dan lakukan audit stok fisik secara terintegrasi.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBackToAdmin}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#C81E1E] hover:bg-[#991B1B] text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan &amp; Terbitkan</span>
              </button>
            </div>
          </div>

          {/* 1. Informasi Dasar Produk */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                <Package className="w-4 h-4 text-[#0F3D75]" />
                1. Informasi Dasar Produk
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-semibold mb-1">
                  Nama Produk <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Variable Frequency Drive (VFD) Inverter 7.5kW 380V"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none focus:border-[#0F3D75]"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Kode SKU Produk <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  placeholder="RTU-VALV-304"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-xs focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Kategori Produk</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Merek / Pabrikan</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Contoh: SKF, KITZ, Schneider"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Negara Asal</label>
                <input
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="Contoh: Jepang, Swedia, Indonesia"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-semibold mb-1">Deskripsi Lengkap Produk</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 2. Media & Foto Produk */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#C81E1E]" />
                2. Media &amp; Foto Produk
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">URL Foto Utama</label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white"
                />
                <div className="mt-2 w-20 h-20 rounded border border-slate-200 bg-slate-50 p-1">
                  <img src={imageUrl} alt="Preview Utama" className="w-full h-full object-contain" />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">URL Foto Hover (Tampak Sudut Lain)</label>
                <input
                  type="url"
                  value={hoverImageUrl}
                  onChange={(e) => setHoverImageUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:bg-white"
                />
                <div className="mt-2 w-20 h-20 rounded border border-slate-200 bg-slate-50 p-1">
                  <img src={hoverImageUrl} alt="Preview Hover" className="w-full h-full object-contain" />
                </div>
              </div>
            </div>
          </div>

          {/* 3. Pengaturan Variasi (Shopee Style) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#0F3D75]" />
                  3. Pengaturan Pilihan Variasi (Shopee Style)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tiap variasi memiliki foto thumbnail, harga, bobot, dan stok masing-masing.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddBundle}
                className="px-3 py-1.5 bg-[#0F3D75] hover:bg-blue-900 text-white rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Variasi</span>
              </button>
            </div>

            <div className="space-y-3">
              {bundles.map((bundle, idx) => (
                <div
                  key={bundle.id}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">Variasi #{idx + 1}</span>
                    {bundles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBundle(idx)}
                        className="text-red-600 hover:text-red-800 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-slate-600 font-semibold mb-0.5">Nama Singkat Variasi</label>
                      <input
                        type="text"
                        value={bundle.name}
                        onChange={(e) => handleUpdateBundle(idx, { name: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                        placeholder="Contoh: Standar Unit, Box Isi 5 Pcs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-semibold mb-0.5">Harga Variasi (Rp)</label>
                      <input
                        type="number"
                        value={bundle.price}
                        onChange={(e) => handleUpdateBundle(idx, { price: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-semibold mb-0.5">Bobot (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={bundle.weightKg}
                        onChange={(e) => handleUpdateBundle(idx, { weightKg: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono text-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-slate-600 font-semibold mb-0.5">URL Foto Variasi</label>
                      <input
                        type="url"
                        value={bundle.imageUrl || ''}
                        onChange={(e) => handleUpdateBundle(idx, { imageUrl: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                        placeholder="https://..."
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-semibold mb-0.5">Stok Variasi</label>
                      <input
                        type="number"
                        value={bundle.stock}
                        onChange={(e) => handleUpdateBundle(idx, { stock: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-semibold mb-0.5">Preview Foto</label>
                      <div className="w-8 h-8 rounded border bg-white p-0.5">
                        <img src={bundle.imageUrl || imageUrl} alt="Preview" className="w-full h-full object-contain" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Spesifikasi Lengkap (Field Dinamis seperti Halaman Detail) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#C81E1E]" />
                  4. Tabel Spesifikasi Produk Detail
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Spesifikasi ini akan langsung tampil di tab "Spesifikasi Produk" pada halaman detail katalog.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddSpec}
                className="px-3 py-1.5 bg-[#C81E1E] hover:bg-[#991B1B] text-white rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Spesifikasi</span>
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {specs.map((sp, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <input
                    type="text"
                    value={sp.label}
                    onChange={(e) => handleUpdateSpec(idx, 'label', e.target.value)}
                    placeholder="Nama Spesifikasi (mis: Diameter, Material)"
                    className="w-1/3 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={sp.value}
                    onChange={(e) => handleUpdateSpec(idx, 'value', e.target.value)}
                    placeholder="Nilai (mis: 60 mm, Stainless Steel 316)"
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteSpec(idx)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 5. Audit & Manajemen Stok Fisik Terintegrasi */}
          <div className="bg-white rounded-xl border border-blue-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-[#0F3D75] uppercase tracking-wide flex items-center gap-2">
                <Boxes className="w-4 h-4 text-[#0F3D75]" />
                5. Audit &amp; Penyesuaian Stok Fisik Gudang
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Setiap perubahan stok akan dicatat dalam audit log permanen untuk transparansi inventaris.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                <span className="text-slate-500 block text-[11px]">Stok Terkini:</span>
                <span className="text-2xl font-bold font-mono text-slate-900">{stock} Unit</span>
                <span className="text-[10px] text-slate-400 block">Batas Minimum: {minStockAlert} Unit</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Penyesuaian Stok Fisik (+ Tambah / - Kurang)
                </label>
                <input
                  type="number"
                  value={auditDelta}
                  onChange={(e) => {
                    const delta = Number(e.target.value);
                    setAuditDelta(delta);
                  }}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-xs focus:bg-white"
                />
                <span className="text-[10px] text-slate-500 block mt-1">
                  Hasil sesudah audit: <strong>{stock + auditDelta} unit</strong>
                </span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Alasan Audit / Opname</label>
                <select
                  value={auditReason}
                  onChange={(e) => setAuditReason(e.target.value as StockReason)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="RESTOCK">Penerimaan Barang Supplier (Restock)</option>
                  <option value="PHYSICAL_COUNT">Hasil Stock Opname Fisik</option>
                  <option value="DAMAGED_GOODS">Barang Cacat / Rusak Gudang</option>
                  <option value="MANUAL_ADJUSTMENT">Koreksi Manual Admin</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-slate-700 font-semibold mb-1">Catatan Audit</label>
                <input
                  type="text"
                  value={auditNotes}
                  onChange={(e) => setAuditNotes(e.target.value)}
                  placeholder="Nomor Berita Acara Opname / Surat Jalan Supplier"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>

            {/* Riwayat Audit Stok SKU ini */}
            {productStockLogs.length > 0 && (
              <div className="pt-3 border-t border-slate-200">
                <span className="font-bold text-xs text-slate-800 block mb-2 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-slate-500" />
                  Riwayat Audit Stok Terdahulu (SKU ini):
                </span>
                <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto text-xs">
                  {productStockLogs.map((log) => (
                    <div key={log.id} className="py-2 flex items-center justify-between text-[11px]">
                      <div>
                        <span className="font-mono text-slate-500">{log.timestamp}</span>
                        <span className="ml-2 font-semibold text-slate-800">{log.reason}</span>
                        <span className="ml-2 text-slate-500 italic">({log.notes})</span>
                      </div>
                      <span className={`font-mono font-bold ${log.delta > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {log.delta > 0 ? `+${log.delta}` : log.delta} Unit
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action Bar */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToAdmin}
              className="px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#C81E1E] hover:bg-[#991B1B] text-white font-bold rounded-lg text-xs flex items-center gap-2 shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Perubahan &amp; Perbarui Katalog</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
