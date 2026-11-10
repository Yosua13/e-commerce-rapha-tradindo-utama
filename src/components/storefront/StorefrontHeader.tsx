import React, { useState, useEffect } from 'react';
import { Search, ShoppingCart, ShieldCheck, UserCheck, LayoutDashboard, User as UserIcon } from 'lucide-react';
import { User, CartItem } from '../../types';
import { calculateCargoWeight } from '../../utils/ecommerceRules';

interface StorefrontHeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  currentUser: User;
  onToggleUserRole: () => void;
  cartItems: CartItem[];
  onOpenCart: () => void;
  onSwitchToAdmin: () => void;
  onOpenProfile?: () => void;
  onOpenMyOrders?: () => void;
}

export const StorefrontHeader: React.FC<StorefrontHeaderProps> = ({
  searchQuery,
  onSearchChange,
  currentUser,
  onToggleUserRole,
  cartItems,
  onOpenCart,
  onSwitchToAdmin,
  onOpenProfile,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalCartWeight = calculateCargoWeight(cartItems);

  return (
    <header
      className={`sticky top-0 z-30 transition-colors duration-250 ease-in-out ${
        isScrolled
          ? 'bg-white text-slate-800 border-b border-slate-200 shadow-sm'
          : 'bg-[#C81E1E] text-white border-b border-red-800/80 shadow-md'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-4">
        {/* Brand Zone: Minimalist & Clean */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div
            className={`w-9 h-9 rounded flex items-center justify-center font-black text-lg tracking-wider shadow-sm transition-colors ${
              isScrolled
                ? 'bg-[#0F3D75] text-white'
                : 'bg-white text-[#C81E1E]'
            }`}
          >
            R
          </div>
          <div className="flex flex-col">
            <span
              className={`font-black text-base tracking-tight leading-tight transition-colors ${
                isScrolled ? 'text-slate-900' : 'text-white'
              }`}
            >
              RAPHA TRADINDO
            </span>
            <span
              className={`text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                isScrolled ? 'text-[#0F3D75]' : 'text-red-100'
              }`}
            >
              Industrial Catalog
            </span>
          </div>
        </div>

        {/* Search Bar: Centered, Wide, Focus on SKU & Product */}
        <div className="flex-1 max-w-xl mx-1 sm:mx-2">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari produk..."
              className={`w-full pl-10 pr-4 py-2 rounded-lg text-sm transition-all focus:outline-none ${
                isScrolled
                  ? 'bg-slate-50 border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0F3D75] focus:ring-1 focus:ring-[#0F3D75]'
                  : 'bg-white text-slate-900 placeholder-slate-500 shadow-inner focus:ring-2 focus:ring-white/40'
              }`}
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Right Action Zone: Role Switcher, Profile, Cart, Admin */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* User Role Switcher for Testing (B2B vs B2C) */}
          <button
            onClick={onToggleUserRole}
            title="Klik untuk beralih role Reguler / Bisnis B2B"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              isScrolled
                ? currentUser.role === 'BUSINESS_CUSTOMER'
                  ? 'bg-blue-50 border-blue-200 text-[#0F3D75]'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                : currentUser.role === 'BUSINESS_CUSTOMER'
                ? 'bg-red-800/80 border-red-400/50 text-white'
                : 'bg-red-700/60 border-red-500/50 text-white hover:bg-red-700'
            }`}
          >
            {currentUser.role === 'BUSINESS_CUSTOMER' ? (
              <ShieldCheck className={`w-3.5 h-3.5 ${isScrolled ? 'text-blue-600' : 'text-blue-200'}`} />
            ) : (
              <UserCheck className={`w-3.5 h-3.5 ${isScrolled ? 'text-slate-500' : 'text-red-200'}`} />
            )}
            <span className="hidden md:inline">
              {currentUser.role === 'BUSINESS_CUSTOMER'
                ? 'B2B (-8%)'
                : currentUser.role === 'GUEST'
                  ? 'Guest (Redis)'
                  : 'Reguler'}
            </span>
          </button>

          {/* Profile Button (Shopee Style) */}
          {onOpenProfile && (
            <button
              onClick={onOpenProfile}
              title="Buka Profil Pengguna, Titik Rumah & Riwayat Pesanan"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                isScrolled
                  ? 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  : 'bg-red-700/60 border-red-500/50 text-white hover:bg-red-700'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline truncate max-w-[90px]">
                {currentUser.name.split(' ')[0]}
              </span>
            </button>
          )}

          {/* Cart Button with Weight Preview */}
          <button
            onClick={onOpenCart}
            aria-label="Buka Keranjang Belanja"
            className={`relative flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
              isScrolled
                ? 'bg-[#C81E1E] text-white hover:bg-[#991B1B]'
                : 'bg-white text-[#C81E1E] hover:bg-red-50 font-bold'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="tabular-nums font-mono">{totalCartCount}</span>
            {totalCartWeight > 0 && (
              <span
                className={`hidden md:inline text-[11px] font-normal border-l pl-1.5 ${
                  isScrolled ? 'text-red-100 border-red-400/40' : 'text-red-700 border-red-200'
                }`}
              >
                {totalCartWeight} kg
              </span>
            )}
          </button>

          {/* Switch to Admin Portal (PrestaShop inspired) */}
          <button
            onClick={onSwitchToAdmin}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-colors text-xs font-medium cursor-pointer ${
              isScrolled
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-slate-900 text-white hover:bg-black shadow-sm'
            }`}
            title="Akses Dashboard Admin & Stok"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Admin</span>
          </button>
        </div>
      </div>
    </header>
  );
};
