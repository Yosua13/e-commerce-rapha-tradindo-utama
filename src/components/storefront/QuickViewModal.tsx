import React, { useState } from 'react';
import { 
  X, 
  ShoppingCart, 
  Star, 
  ExternalLink, 
  Plus, 
  Minus, 
  CheckCircle,
  Truck
} from 'lucide-react';
import { Product, ProductBundle, UserRole } from '../../types';
import { formatRupiah } from '../../utils/ecommerceRules';

interface QuickViewModalProps {
  product: Product | null;
  userRole: UserRole;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number, bundle?: ProductBundle) => void;
  onOpenFullDetail: (product: Product) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  userRole,
  onClose,
  onAddToCart,
  onOpenFullDetail,
}) => {
  if (!product) return null;

  const [selectedBundleId, setSelectedBundleId] = useState<string>(
    product.bundles?.[0]?.id || ''
  );
  const selectedBundle = product.bundles?.find((b) => b.id === selectedBundleId) || product.bundles?.[0];

  const [activeImage, setActiveImage] = useState<string>(
    selectedBundle?.imageUrl || product.imageUrl
  );
  const [qty, setQty] = useState(1);
  const [addedToast, setAddedToast] = useState(false);

  const activeBasePrice = selectedBundle ? selectedBundle.price : product.price;

  const finalUnitPrice = userRole === 'BUSINESS_CUSTOMER' && product.is_price_visible
    ? Math.round(activeBasePrice * 0.92)
    : activeBasePrice;

  const handleSelectVariation = (bundle: ProductBundle) => {
    setSelectedBundleId(bundle.id);
    if (bundle.imageUrl) {
      setActiveImage(bundle.imageUrl);
    }
  };

  const handleAdd = () => {
    onAddToCart(product, qty, selectedBundle);
    setAddedToast(true);
    setTimeout(() => {
      setAddedToast(false);
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div 
        className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-bold text-[#0F3D75] uppercase tracking-wide flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#C81E1E]" />
            Detail Kilat Produk
          </span>
          <button
            onClick={onClose}
            aria-label="Tutup Detail Kilat"
            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-12 gap-5">
          {/* Image */}
          <div className="sm:col-span-5 flex flex-col items-center">
            <div className="w-full aspect-square bg-slate-50 rounded-lg border border-slate-200 p-3 flex items-center justify-center">
              <img
                src={activeImage || product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="max-h-56 object-contain transition-all duration-200"
              />
            </div>
            <div className="mt-2 text-center text-[11px] text-slate-500 flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-[#0F3D75]" />
              <span>Bobot: {selectedBundle ? selectedBundle.weightKg : product.weightKg} kg</span>
            </div>
          </div>

          {/* Details & Variant Bundle */}
          <div className="sm:col-span-7 space-y-3">
            <div>
              <span className="text-[10px] font-bold text-[#0F3D75] uppercase tracking-wider block">
                {product.categoryName} · {product.brand}
              </span>
              <h3 className="text-sm font-bold text-slate-900 leading-snug">
                {product.name}
              </h3>

              <div className="mt-1 flex items-center gap-3 text-xs">
                <div className="flex items-center gap-1 text-amber-500 font-bold">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span>{product.rating}</span>
                </div>
                <span className="text-slate-300">|</span>
                <span className="text-slate-600">{product.totalSold} Terjual</span>
              </div>
            </div>

            {/* Price */}
            <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100 flex items-baseline justify-between">
              <div>
                <span className="text-lg font-bold text-[#C81E1E] font-mono tabular-nums">
                  {product.is_price_visible ? formatRupiah(finalUnitPrice) : 'Harga: Hubungi Sales'}
                </span>
                {userRole === 'BUSINESS_CUSTOMER' && product.is_price_visible && (
                  <span className="text-xs text-blue-700 block font-medium">
                    (Diskon B2B 8% Aktif)
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-400">Siap Kirim Kargo</span>
            </div>

            {/* Shopee-style Variasi Selection */}
            {product.bundles && product.bundles.length > 0 && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                  Variasi:
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.bundles.map((bundle) => {
                    const isSelected = selectedBundle?.id === bundle.id;
                    const thumb = bundle.imageUrl || product.imageUrl;
                    return (
                      <button
                        key={bundle.id}
                        type="button"
                        onClick={() => handleSelectVariation(bundle)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs border text-xs transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#C81E1E] text-[#C81E1E] bg-white ring-1 ring-[#C81E1E] font-semibold'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <img
                          src={thumb}
                          alt={bundle.name}
                          className="w-6 h-6 object-cover rounded-2xs border border-slate-200 shrink-0"
                        />
                        <span className="text-[11px]">{bundle.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Stepper & Add */}
            <div className="pt-2 flex items-center gap-3">
              <div className="flex items-center border border-slate-300 rounded bg-white">
                <button
                  type="button"
                  onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                  className="p-1 hover:bg-slate-100 text-slate-600"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center text-xs font-mono font-bold text-slate-900">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((prev) => prev + 1)}
                  className="p-1 hover:bg-slate-100 text-slate-600"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 py-2 px-3 bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>{addedToast ? 'Ditambahkan ke Keranjang!' : 'Masukkan Keranjang'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullDetail(product);
              }}
              className="w-full text-center text-xs text-[#0F3D75] hover:text-blue-900 font-semibold flex items-center justify-center gap-1 pt-1"
            >
              <span>Buka Halaman Detail Penuh (Spesifikasi &amp; Review Lengkap)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
