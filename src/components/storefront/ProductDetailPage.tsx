import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Star, 
  ShoppingCart, 
  MessageCircle, 
  Truck, 
  ShieldCheck, 
  CheckCircle, 
  Plus, 
  Minus, 
  ZoomIn, 
  X, 
  Building2, 
  ThumbsUp, 
  FileText,
  BadgeCheck,
  ChevronRight,
  PackageCheck
} from 'lucide-react';
import { Product, ProductBundle, UserRole } from '../../types';
import { formatRupiah, generateWhatsAppQuoteUrl } from '../../utils/ecommerceRules';

interface ProductDetailPageProps {
  product: Product;
  userRole: UserRole;
  onBackToCatalog: () => void;
  onAddToCart: (product: Product, quantity: number, bundle?: ProductBundle) => void;
  onDirectCheckout: (product: Product, quantity: number, bundle?: ProductBundle) => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  userRole,
  onBackToCatalog,
  onAddToCart,
  onDirectCheckout,
}) => {
  // Selected Bundle / Variant (Shopee style)
  const [selectedBundleId, setSelectedBundleId] = useState<string>(
    product.bundles?.[0]?.id || ''
  );
  const selectedBundle = product.bundles?.find((b) => b.id === selectedBundleId) || product.bundles?.[0];

  // Gallery images (combine base images and variation images without duplicates)
  const baseGallery = product.images && product.images.length > 0 
    ? product.images 
    : [product.imageUrl, product.hoverImageUrl || product.imageUrl];

  const variationImages = (product.bundles || [])
    .map((b) => b.imageUrl)
    .filter((url): url is string => Boolean(url));

  const allGalleryImages = Array.from(new Set([...baseGallery, ...variationImages]));

  // Active displayed image (switches when variation is clicked or thumbnail is clicked)
  const [activeImage, setActiveImage] = useState<string>(
    selectedBundle?.imageUrl || allGalleryImages[0] || product.imageUrl
  );
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxZoomLevel, setLightboxZoomLevel] = useState(1);

  // Dynamic price based on bundle
  const currentBasePrice = selectedBundle ? selectedBundle.price : product.price;
  const currentUnitPrice = userRole === 'BUSINESS_CUSTOMER' && product.is_price_visible
    ? Math.round(currentBasePrice * 0.92)
    : currentBasePrice;

  const currentWeightKg = selectedBundle ? selectedBundle.weightKg : product.weightKg;
  const currentStock = selectedBundle ? selectedBundle.stock : product.stock;

  // Handle variation selection (Shopee behavior: switch main photo, price, weight, stock)
  const handleSelectVariation = (bundle: ProductBundle) => {
    setSelectedBundleId(bundle.id);
    if (bundle.imageUrl) {
      setActiveImage(bundle.imageUrl);
    }
  };

  // Quantity stepper
  const [qty, setQty] = useState(1);
  const [showCartSuccess, setShowCartSuccess] = useState(false);

  // Reviews filter
  const [reviewFilter, setReviewFilter] = useState<'ALL' | '5_STAR' | '4_STAR'>('ALL');

  const filteredReviews = (product.reviews || []).filter((r) => {
    if (reviewFilter === '5_STAR') return r.rating === 5;
    if (reviewFilter === '4_STAR') return r.rating === 4;
    return true;
  });

  const handleAddToCartClick = () => {
    onAddToCart(product, qty, selectedBundle);
    setShowCartSuccess(true);
    setTimeout(() => setShowCartSuccess(false), 2500);
  };

  const handleBuyNowClick = () => {
    onDirectCheckout(product, qty, selectedBundle);
  };

  const handleOpenWhatsApp = () => {
    const url = generateWhatsAppQuoteUrl(product);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const activeIndex = allGalleryImages.indexOf(activeImage);

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* Top Breadcrumbs & Back Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <button
            onClick={onBackToCatalog}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#0F3D75] hover:text-blue-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Katalog Produk</span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500">
            <span>Beranda</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span>{product.categoryName}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium text-slate-900 truncate max-w-xs">{product.name}</span>
          </div>
        </div>
      </div>

      {/* Main Product Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        
        {/* Top Product Showcase Card (Shopee style layout) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Gallery & Lightbox Zoom (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            {/* Main Image with Zoom Trigger */}
            <div 
              onClick={() => setIsLightboxOpen(true)}
              className="relative aspect-square bg-slate-50 rounded-xl border border-slate-200 p-4 flex items-center justify-center cursor-zoom-in overflow-hidden group"
              title="Klik untuk memperbesar gambar"
            >
              <img
                src={activeImage || product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
              />

              <div className="absolute bottom-3 right-3 bg-slate-900/80 text-white text-[11px] font-semibold px-2.5 py-1 rounded-md backdrop-blur-xs flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Perbesar Gambar ({activeIndex >= 0 ? activeIndex + 1 : 1}/{allGalleryImages.length})</span>
              </div>
            </div>

            {/* Thumbnail Strip */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {allGalleryImages.map((imgUrl, idx) => {
                const isActive = activeImage === imgUrl;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    className={`w-16 h-16 rounded-lg border-2 p-1 bg-white shrink-0 transition-all ${
                      isActive 
                        ? 'border-[#C81E1E] ring-1 ring-[#C81E1E]' 
                        : 'border-slate-200 hover:border-slate-400 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-contain"
                    />
                  </button>
                );
              })}
            </div>

            {/* Security & Warranty Trust Badges */}
            <div className="pt-2 grid grid-cols-2 gap-2 text-xs text-slate-600">
              <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-100">
                <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                <span className="text-[11px]">100% Produk Original Bergaransi</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-100">
                <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-[11px]">Faktur Pajak &amp; PPN 11% Resmi</span>
              </div>
            </div>
          </div>

          {/* Right Column: Title, Ratings, Dynamic Bundle & Buy Action (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              {/* Category & Brand Header */}
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F3D75] uppercase tracking-wide mb-1">
                <span>{product.brand}</span>
                <span className="text-slate-300">·</span>
                <span>{product.categoryName}</span>
              </div>

              {/* Product Title */}
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                {product.name}
              </h1>

              {/* Shopee-style Rating, Review Count & Sold Count strip */}
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs pb-3 border-b border-slate-100">
                {/* Rating */}
                <div className="flex items-center gap-1.5 text-amber-500 font-bold">
                  <span className="underline text-sm">{product.rating}</span>
                  <div className="flex">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                </div>

                <span className="text-slate-300">|</span>

                {/* Review Count */}
                <div className="text-slate-700">
                  <strong className="underline text-slate-900">{product.reviewCount}</strong> Penilaian
                </div>

                <span className="text-slate-300">|</span>

                {/* Sold Count */}
                <div className="text-slate-700">
                  <strong className="text-slate-900">{product.totalSold}</strong> Terjual
                </div>
              </div>
            </div>

            {/* Price Box with B2B wholesale discount */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <span className="text-xs text-slate-500 block">Harga Satuan Resmi:</span>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-2xl sm:text-3xl font-extrabold text-[#C81E1E] font-mono tabular-nums">
                  {product.is_price_visible ? formatRupiah(currentUnitPrice) : 'Harga: Hubungi Sales'}
                </span>

                {userRole === 'BUSINESS_CUSTOMER' && product.is_price_visible && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-400 line-through font-mono tabular-nums">
                      {formatRupiah(currentBasePrice)}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-[#0F3D75] border border-blue-200 flex items-center gap-1">
                      <Building2 className="w-3 h-3" />
                      Diskon B2B 8% Aktif
                    </span>
                  </div>
                )}
              </div>
              <span className="text-[11px] text-slate-500 block pt-0.5">
                {product.is_price_visible ? 'Harga resmi belum termasuk PPN 11% (Dihitung saat faktur checkout).' : 'Hubungi Sales Engineer untuk surat penawaran harga resmi (SPH).'}
              </span>
            </div>

            {/* Shopee-style "Variasi" Selector */}
            {product.bundles && product.bundles.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
                  <label className="sm:w-16 shrink-0 text-xs font-bold text-slate-600 sm:pt-2 uppercase tracking-wide">
                    Variasi
                  </label>
                  <div className="flex-1 flex flex-wrap gap-2.5">
                    {product.bundles.map((bundle) => {
                      const isSelected = selectedBundle?.id === bundle.id;
                      const thumb = bundle.imageUrl || product.imageUrl;
                      return (
                        <button
                          key={bundle.id}
                          type="button"
                          onClick={() => handleSelectVariation(bundle)}
                          className={`inline-flex items-center gap-2 px-3 py-2 rounded-xs border text-xs transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#C81E1E] text-[#C81E1E] bg-white ring-1 ring-[#C81E1E] shadow-2xs font-semibold'
                              : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:text-slate-900'
                          }`}
                        >
                          <img
                            src={thumb}
                            alt={bundle.name}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 object-cover rounded-2xs border border-slate-200 shrink-0"
                          />
                          <span>{bundle.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Variation Helper Row */}
                {selectedBundle && (
                  <div className="sm:ml-20 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-800">
                        Varian Terpilih: <strong className="text-[#0F3D75]">{selectedBundle.name}</strong>
                      </span>
                      <div className="flex items-center gap-3 text-slate-500 font-mono">
                        <span>Bobot: <strong className="text-slate-800">{currentWeightKg} kg</strong></span>
                        <span>·</span>
                        <span>Stok: <strong className="text-slate-800">{currentStock} unit</strong></span>
                      </div>
                    </div>
                    {selectedBundle.description && (
                      <p className="text-[11px] text-slate-600">
                        {selectedBundle.description}
                      </p>
                    )}
                    {selectedBundle.includes && selectedBundle.includes.length > 0 && (
                      <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-200/60">
                        <span className="font-semibold text-slate-700">Kelengkapan Paket: </span>
                        {selectedBundle.includes.join(' · ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Cargo Logistics Shipping Info Strip */}
            <div className="py-2.5 border-y border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#0F3D75] shrink-0" />
                <span>Pengiriman: <strong>Kargo Ekspedisi (Baraka, Indah, Dakota, JTR)</strong></span>
              </div>
              <span className="font-semibold text-slate-900">Mulai Rp 3.500/kg</span>
            </div>

            {/* Quantity Selector & Stock Status */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-4">
                <span className="text-xs font-semibold text-slate-700">Kuantitas:</span>
                <div className="flex items-center border border-slate-300 rounded-lg bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                    disabled={qty <= 1}
                    className="p-2 hover:bg-slate-100 disabled:opacity-30 text-slate-600"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono font-bold text-xs text-slate-900">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((prev) => Math.min(currentStock, prev + 1))}
                    disabled={qty >= currentStock}
                    className="p-2 hover:bg-slate-100 disabled:opacity-30 text-slate-600"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span className="text-xs text-slate-500">
                  Tersedia untuk pengiriman kargo ({currentStock} unit di gudang)
                </span>
              </div>

              {/* Action Buttons: Red and Blue Corporate Colors */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                {product.is_price_visible ? (
                  <>
                    {/* Add to Cart */}
                    <button
                      type="button"
                      onClick={handleAddToCartClick}
                      disabled={currentStock <= 0}
                      className="flex-1 py-3 px-4 rounded-lg border-2 border-[#0F3D75] text-[#0F3D75] bg-blue-50/40 hover:bg-[#0F3D75] hover:text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-xs disabled:opacity-40"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>{showCartSuccess ? '✓ Berhasil Masuk Keranjang' : 'Masukkan Keranjang'}</span>
                    </button>

                    {/* Buy Now (Checkout) */}
                    <button
                      type="button"
                      onClick={handleBuyNowClick}
                      disabled={currentStock <= 0}
                      className="flex-1 py-3 px-4 rounded-lg bg-[#C81E1E] hover:bg-[#991B1B] text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md disabled:bg-slate-300"
                    >
                      <span>Beli Sekarang</span>
                    </button>
                  </>
                ) : (
                  /* Call for Price WhatsApp Button */
                  <button
                    type="button"
                    onClick={handleOpenWhatsApp}
                    className="w-full py-3 px-4 rounded-lg bg-[#16A34A] hover:bg-[#15803d] text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Minta Penawaran Resmi via WhatsApp</span>
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>

        {/* Section 2: Shopee-style "Spesifikasi Produk" */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 sm:p-7 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <span className="w-1.5 h-4 bg-[#0F3D75] rounded-xs" />
              Spesifikasi Produk
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-8 text-xs">
            {product.specs.map((spec, i) => (
              <div key={i} className="flex justify-between sm:justify-start border-b border-slate-100 pb-2">
                <span className="w-40 text-slate-500 font-medium">{spec.label}</span>
                <span className="text-slate-900 font-semibold">{spec.value}</span>
              </div>
            ))}
            <div className="flex justify-between sm:justify-start border-b border-slate-100 pb-2">
              <span className="w-40 text-slate-500 font-medium">Kondisi</span>
              <span className="text-emerald-700 font-semibold">100% Baru &amp; Segel Pabrik</span>
            </div>
            <div className="flex justify-between sm:justify-start border-b border-slate-100 pb-2">
              <span className="w-40 text-slate-500 font-medium">Asal Pengiriman</span>
              <span className="text-slate-900 font-semibold">Jakarta Timur (Gudang Pusat Rapha)</span>
            </div>
          </div>
        </div>

        {/* Section 3: "Deskripsi Produk" */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 sm:p-7 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <span className="w-1.5 h-4 bg-[#C81E1E] rounded-xs" />
              Deskripsi Produk
            </h2>
          </div>

          <div className="text-xs text-slate-700 leading-relaxed space-y-3">
            <p className="font-medium text-slate-900">
              {product.description}
            </p>
            <p>
              Seluruh unit yang didistribusikan oleh <strong>PT Rapha Tradindo Utama</strong> telah melalui inspeksi mutu ketat sesuai standar sertifikasi manufaktur pabrikan. Unit siap dikirimkan menggunakan packing peti pallet kayu untuk pengiriman jarak jauh antar pulau di Indonesia via armada kargo resmi.
            </p>
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-1.5 font-sans">
              <span className="font-bold text-slate-800 block text-[11px] uppercase tracking-wide">
                Keunggulan Layanan PT Rapha Tradindo Utama:
              </span>
              <p>✓ Faktur Pajak Elektronik &amp; Surat Jalan Terbit Otomatis.</p>
              <p>✓ Jaminan Keaslian Produk 100% dengan Certificate of Origin / Mill Test Report.</p>
              <p>✓ Ekspedisi Kargo Berat Khusus Mesin (Palletizing &amp; Tracking Terintegrasi).</p>
            </div>
          </div>
        </div>

        {/* Section 4: Shopee-style "Penilaian Produk (Ulasan Pembeli)" */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 sm:p-7 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <span className="w-1.5 h-4 bg-amber-500 rounded-xs" />
              Penilaian Produk &amp; Ulasan Pembeli
            </h2>
          </div>

          {/* Shopee-style Rating Summary Box */}
          <div className="p-4 bg-amber-50/50 rounded-xl border border-amber-200/70 flex flex-col sm:flex-row items-center gap-6">
            <div className="text-center sm:text-left space-y-1">
              <div className="flex items-baseline justify-center sm:justify-start gap-1">
                <span className="text-3xl font-extrabold text-amber-600 font-mono">{product.rating}</span>
                <span className="text-xs text-slate-500 font-medium">dari 5</span>
              </div>
              <div className="flex justify-center sm:justify-start text-amber-400">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <span className="text-[11px] text-slate-500 block">Berdasarkan {product.reviewCount} ulasan</span>
            </div>

            {/* Filter Chips */}
            <div className="flex-1 flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => setReviewFilter('ALL')}
                className={`px-3 py-1.5 rounded-md border font-semibold transition-colors ${
                  reviewFilter === 'ALL'
                    ? 'bg-[#0F3D75] text-white border-[#0F3D75]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Semua Ulasan ({product.reviews?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('5_STAR')}
                className={`px-3 py-1.5 rounded-md border font-semibold transition-colors ${
                  reviewFilter === '5_STAR'
                    ? 'bg-[#0F3D75] text-white border-[#0F3D75]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                5 Bintang ★
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('4_STAR')}
                className={`px-3 py-1.5 rounded-md border font-semibold transition-colors ${
                  reviewFilter === '4_STAR'
                    ? 'bg-[#0F3D75] text-white border-[#0F3D75]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                4 Bintang ★
              </button>
            </div>
          </div>

          {/* Reviews List */}
          <div className="divide-y divide-slate-100">
            {filteredReviews.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Belum ada ulasan untuk filter ini.
              </div>
            ) : (
              filteredReviews.map((rev) => (
                <div key={rev.id} className="py-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900">{rev.userName}</span>
                        {rev.userCompany && (
                          <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200 flex items-center gap-1">
                            <BadgeCheck className="w-3 h-3 text-blue-600" />
                            {rev.userCompany}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex text-amber-400">
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <Star key={i} className="w-3 h-3 fill-current" />
                          ))}
                        </div>
                        <span className="text-[10px] text-slate-400">{rev.date}</span>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 font-medium">
                      Varian: <strong className="text-slate-800">{rev.variantBought}</strong>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">
                    {rev.comment}
                  </p>

                  <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-1">
                    <button className="flex items-center gap-1 hover:text-slate-600">
                      <ThumbsUp className="w-3 h-3" />
                      <span>Membantu ({rev.helpfulCount})</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* Lightbox Zoom Modal */}
      {isLightboxOpen && (
        <div 
          onClick={() => {
            setIsLightboxOpen(false);
            setLightboxZoomLevel(1);
          }}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
        >
          {/* Lightbox Controls */}
          <div 
            onClick={(e) => e.stopPropagation()}
            className="absolute top-4 right-4 flex items-center gap-3 text-white z-20"
          >
            <button
              onClick={() => setLightboxZoomLevel((prev) => Math.min(2.5, prev + 0.3))}
              className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-bold"
              title="Perbesar"
            >
              + Zoom
            </button>
            <button
              onClick={() => setLightboxZoomLevel((prev) => Math.max(1, prev - 0.3))}
              className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-bold"
              title="Perkecil"
            >
              - Zoom
            </button>
            <button
              onClick={() => {
                setIsLightboxOpen(false);
                setLightboxZoomLevel(1);
              }}
              className="p-2 rounded-full bg-white/20 hover:bg-red-600 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Lightbox Image */}
          <div 
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl max-h-[85vh] overflow-hidden flex items-center justify-center"
          >
            <img
              src={activeImage || product.imageUrl}
              alt={product.name}
              className="max-h-[80vh] max-w-full object-contain transition-transform duration-200 cursor-grab"
              style={{ transform: `scale(${lightboxZoomLevel})` }}
            />
          </div>

          {/* Thumbnails row in Lightbox */}
          <div 
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-4 flex items-center gap-2 z-20"
          >
            {allGalleryImages.map((img, i) => (
              <button
                key={i}
                onClick={() => {
                  setActiveImage(img);
                  setLightboxZoomLevel(1);
                }}
                className={`w-12 h-12 rounded-lg border-2 overflow-hidden bg-white ${
                  activeImage === img ? 'border-[#C81E1E]' : 'border-white/40 opacity-70'
                }`}
              >
                <img src={img} alt="Thumb" className="w-full h-full object-contain" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
