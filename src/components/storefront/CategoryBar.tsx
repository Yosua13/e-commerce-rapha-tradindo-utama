import React from 'react';
import { 
  Layers, 
  Gauge, 
  Cog, 
  Activity, 
  Wrench, 
  Cpu, 
  Shield, 
  Check, 
  RotateCcw,
  Star,
  Flame,
  ArrowUpDown
} from 'lucide-react';
import { Category } from '../../types';

interface CategoryBarProps {
  categories: Category[];
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  inStockOnly: boolean;
  onToggleInStockOnly: () => void;
  priceFilter: 'ALL' | 'PRICE_ONLY' | 'CALL_FOR_PRICE';
  onChangePriceFilter: (filter: 'ALL' | 'PRICE_ONLY' | 'CALL_FOR_PRICE') => void;
  minRatingFilter: number;
  onToggleMinRating: (rating: number) => void;
  sortBy: 'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING';
  onChangeSortBy: (sort: 'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING') => void;
  onResetFilters: () => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  Layers: <Layers className="w-5 h-5" />,
  Gauge: <Gauge className="w-5 h-5" />,
  Cog: <Cog className="w-5 h-5" />,
  Activity: <Activity className="w-5 h-5" />,
  Wrench: <Wrench className="w-5 h-5" />,
  Cpu: <Cpu className="w-5 h-5" />,
  Shield: <Shield className="w-5 h-5" />,
};

export const CategoryBar: React.FC<CategoryBarProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory,
  inStockOnly,
  onToggleInStockOnly,
  priceFilter,
  onChangePriceFilter,
  minRatingFilter,
  onToggleMinRating,
  sortBy,
  onChangeSortBy,
  onResetFilters,
}) => {
  return (
    <div className="w-full bg-white border-b border-slate-200 shadow-2xs mb-5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-4">
        
        {/* Shopee-style Category Icon Strip (Under App Bar) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-1.5 h-3.5 bg-[#C81E1E] rounded-xs" />
              KATEGORI PRODUK
            </span>
          </div>

          {/* Horizontal Grid of Circular Category Icons (Exact Shopee style from user screenshot) */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5 sm:gap-3">
            {categories.map((cat) => {
              const isSelected = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => onSelectCategory(cat.id)}
                  className={`group flex flex-col items-center p-2 rounded-xl border text-center transition-all ${
                    isSelected
                      ? 'border-[#0F3D75] bg-blue-50/70 shadow-xs ring-1 ring-[#0F3D75]'
                      : 'border-slate-100 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {/* Circular Avatar / Image Container */}
                  <div
                    className={`w-12 h-12 rounded-full overflow-hidden flex items-center justify-center p-1 border transition-transform group-hover:scale-105 ${
                      isSelected
                        ? 'border-[#0F3D75] bg-[#0F3D75] text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {cat.imageUrl ? (
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-full"
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.style.display = 'none';
                        }}
                      />
                    ) : (
                      CATEGORY_ICONS[cat.iconName] || <Layers className="w-5 h-5" />
                    )}
                  </div>

                  {/* Category Name Label */}
                  <span
                    className={`mt-2 text-[11px] leading-tight font-medium line-clamp-2 ${
                      isSelected
                        ? 'text-[#0F3D75] font-bold'
                        : 'text-slate-700 group-hover:text-slate-900'
                    }`}
                  >
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Filter & Sort Ribbon */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 font-semibold text-[11px] uppercase tracking-wider">
              Filter Cepat:
            </span>

            {/* In Stock Only */}
            <button
              onClick={onToggleInStockOnly}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                inStockOnly
                  ? 'bg-[#C81E1E] text-white border-[#C81E1E] shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
              }`}
            >
              <Check className={`w-3 h-3 ${inStockOnly ? 'opacity-100' : 'opacity-0'}`} />
              <span>Stok Tersedia</span>
            </button>

            {/* Rating 4.8+ */}
            <button
              onClick={() => onToggleMinRating(minRatingFilter === 4.8 ? 0 : 4.8)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                minRatingFilter === 4.8
                  ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
              }`}
            >
              <Star className="w-3 h-3 fill-current text-amber-400" />
              <span>Rating 4.8+</span>
            </button>

            {/* Price Visible vs CFP */}
            <button
              onClick={() => onChangePriceFilter(priceFilter === 'PRICE_ONLY' ? 'ALL' : 'PRICE_ONLY')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                priceFilter === 'PRICE_ONLY'
                  ? 'bg-[#0F3D75] text-white border-[#0F3D75] shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
              }`}
            >
              Harga Langsung (Beli)
            </button>

            <button
              onClick={() => onChangePriceFilter(priceFilter === 'CALL_FOR_PRICE' ? 'ALL' : 'CALL_FOR_PRICE')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                priceFilter === 'CALL_FOR_PRICE'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
              }`}
            >
              Call for Price (WhatsApp)
            </button>

            {(inStockOnly || minRatingFilter > 0 || priceFilter !== 'ALL' || selectedCategoryId !== 'cat-all') && (
              <button
                onClick={onResetFilters}
                className="text-[11px] text-slate-500 hover:text-[#C81E1E] flex items-center gap-1 ml-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Filter
              </button>
            )}
          </div>

          {/* Sort By Controls */}
          <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-lg border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium px-1 flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3" />
              Urutkan:
            </span>

            <button
              onClick={() => onChangeSortBy('POPULAR')}
              className={`px-2.5 py-0.5 rounded text-xs font-medium transition-colors ${
                sortBy === 'POPULAR'
                  ? 'bg-[#0F3D75] text-white font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Terlaris
            </button>

            <button
              onClick={() => onChangeSortBy('PRICE_ASC')}
              className={`px-2.5 py-0.5 rounded text-xs font-medium transition-colors ${
                sortBy === 'PRICE_ASC'
                  ? 'bg-[#0F3D75] text-white font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Harga Terendah
            </button>

            <button
              onClick={() => onChangeSortBy('PRICE_DESC')}
              className={`px-2.5 py-0.5 rounded text-xs font-medium transition-colors ${
                sortBy === 'PRICE_DESC'
                  ? 'bg-[#0F3D75] text-white font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Harga Tertinggi
            </button>

            <button
              onClick={() => onChangeSortBy('RATING')}
              className={`px-2.5 py-0.5 rounded text-xs font-medium transition-colors ${
                sortBy === 'RATING'
                  ? 'bg-[#0F3D75] text-white font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rating Tertinggi
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
