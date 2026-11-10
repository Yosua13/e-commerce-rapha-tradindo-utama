import React, { useState } from 'react';
import { Star, Eye, ExternalLink, Zap } from 'lucide-react';
import { Product, UserRole } from '../../types';
import { formatRupiah } from '../../utils/ecommerceRules';

interface ProductCardProps {
  product: Product;
  userRole: UserRole;
  onOpenQuickView: (product: Product) => void;
  onOpenFullDetail: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = React.memo(({
  product,
  userRole,
  onOpenQuickView,
  onOpenFullDetail,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  // Availability badge without stock numbers, bold colored bg, white font
  const getAvailabilityBadge = () => {
    if (product.stock <= 0) {
      return {
        label: 'HABIS',
        className: 'bg-[#C81E1E] text-white',
      };
    }
    if (product.stock <= product.minStockAlert) {
      return {
        label: 'STOK TERBATAS',
        className: 'bg-amber-600 text-white',
      };
    }
    return {
      label: 'TERSEDIA',
      className: 'bg-emerald-600 border border-emerald-400 text-white font-bold',
    };
  };

  const badge = getAvailabilityBadge();

  // B2B discount preview if applicable
  const b2bUnitPrice = userRole === 'BUSINESS_CUSTOMER' && product.is_price_visible
    ? Math.round(product.price * 0.92)
    : product.price;

  // Format sold count nicely (e.g. 1.4rb terjual)
  const formatSoldCount = (count: number) => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1).replace('.0', '')}rb terjual`;
    }
    return `${count} terjual`;
  };

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={() => onOpenFullDetail(product)}
      className="group relative bg-white rounded-lg border border-slate-200 hover:border-[#0F3D75]/60 hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden cursor-pointer"
    >
      <div>
        {/* Product Image Area with Auto-Switch on Hover */}
        <div className="relative aspect-square w-full bg-slate-50 p-3 flex items-center justify-center overflow-hidden">
          <img
            src={isHovered && product.hoverImageUrl ? product.hoverImageUrl : product.imageUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain transition-all duration-300 group-hover:scale-105"
            onError={(e) => {
              const target = e.currentTarget;
              target.onerror = null;
              target.src = 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80';
            }}
          />

          {/* Bold White Text Status Badge (No Numbers) */}
          <span
            className={`absolute top-2 left-2 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-xs shadow-xs ${badge.className}`}
          >
            {badge.label}
          </span>

          {/* Non-intrusive floating hover popup action bar */}
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`absolute inset-x-2 bottom-2 z-20 transition-all duration-200 flex flex-col gap-1 ${
              isHovered ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-1 pointer-events-none'
            }`}
          >
            <div className="bg-white/95 backdrop-blur-xs rounded-lg p-1.5 shadow-lg border border-slate-200/80 flex items-center justify-between gap-1 text-[10px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickView(product);
                }}
                className="flex-1 py-1 px-1.5 bg-slate-100 hover:bg-[#0F3D75] hover:text-white text-slate-800 rounded font-semibold transition-colors flex items-center justify-center gap-1"
                title="Lihat spesifikasi &amp; varian kilat"
              >
                <Zap className="w-3 h-3 text-amber-500" />
                <span className="truncate">Detail Kilat</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenFullDetail(product);
                }}
                className="flex-1 py-1 px-1.5 bg-[#C81E1E] hover:bg-[#991B1B] text-white rounded font-semibold transition-colors flex items-center justify-center gap-1"
                title="Buka halaman produk lengkap"
              >
                <ExternalLink className="w-3 h-3" />
                <span className="truncate">Detail Penuh</span>
              </button>
            </div>
          </div>
        </div>

        {/* Product Card Details */}
        <div className="p-2.5 space-y-1">
          {/* Title */}
          <h3 className="text-xs font-medium text-slate-800 line-clamp-2 leading-snug group-hover:text-[#0F3D75] transition-colors h-8">
            {product.name}
          </h3>

          {/* Price */}
          <div className="pt-1 flex items-baseline justify-between">
            {product.is_price_visible ? (
              <div>
                <span className="text-sm font-bold text-[#C81E1E] font-mono tabular-nums block">
                  {formatRupiah(b2bUnitPrice)}
                </span>
                {userRole === 'BUSINESS_CUSTOMER' && (
                  <span className="text-[10px] text-slate-400 line-through tabular-nums font-mono">
                    {formatRupiah(product.price)}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs font-bold text-[#0F3D75]">
                Hubungi Sales
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Card Footer: Rating & Sold Count */}
      <div className="p-2.5 pt-0 border-t border-slate-100/70 mt-1">
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1.5">
          {/* Rating */}
          <div className="flex items-center gap-1">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
            <span className="font-bold text-slate-700">{product.rating}</span>
          </div>

          {/* Sold Count */}
          <span className="text-slate-500 truncate">
            {formatSoldCount(product.totalSold)}
          </span>
        </div>
      </div>
    </div>
  );
});
