import React from 'react';
import { X, Trash2, Plus, Minus, ShoppingCart, Truck, ArrowRight } from 'lucide-react';
import { CartItem, UserRole } from '../../types';
import { formatRupiah, calculateCargoWeight } from '../../utils/ecommerceRules';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  userRole: UserRole;
  onUpdateQuantity: (productId: string, newQty: number) => void;
  onRemoveItem: (productId: string) => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cartItems,
  userRole,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}) => {
  if (!isOpen) return null;

  const totalWeightKg = calculateCargoWeight(cartItems);

  const subtotal = cartItems.reduce((sum, item) => {
    const basePrice = item.selectedBundle ? item.selectedBundle.price : item.product.price;
    const unitPrice = userRole === 'BUSINESS_CUSTOMER'
      ? Math.round(basePrice * 0.92)
      : basePrice;
    return sum + unitPrice * item.quantity;
  }, 0);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-xs flex justify-end">
      <div 
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-[#0F3D75]" />
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
              Keranjang Kargo ({cartItems.length} Produk)
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup Keranjang"
            className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cargo Weight Alert Banner */}
        {cartItems.length > 0 && (
          <div className="px-4 py-2.5 bg-blue-50/80 border-b border-blue-100 flex items-center justify-between text-xs text-[#0F3D75]">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#0F3D75] shrink-0" />
              <span>Akumulasi Bobot Kargo:</span>
            </div>
            <span className="font-mono font-bold text-sm bg-white px-2 py-0.5 rounded border border-blue-200">
              {totalWeightKg} kg
            </span>
          </div>
        )}

        {/* Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cartItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
              <ShoppingCart className="w-12 h-12 stroke-1 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-600">Keranjang Masih Kosong</p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                Pilih produk industrial dari katalog dan tambahkan kuantitas yang dibutuhkan.
              </p>
            </div>
          ) : (
            cartItems.map((item) => {
              const basePrice = item.selectedBundle ? item.selectedBundle.price : item.product.price;
              const unitPrice = userRole === 'BUSINESS_CUSTOMER'
                ? Math.round(basePrice * 0.92)
                : basePrice;
              const lineTotal = unitPrice * item.quantity;
              const itemWeight = item.selectedBundle ? item.selectedBundle.weightKg : item.product.weightKg;
              const lineWeight = Math.round(itemWeight * item.quantity * 100) / 100;

              return (
                <div
                  key={`${item.product.id}-${item.selectedBundle?.id || 'standard'}`}
                  className="bg-slate-50 rounded-lg border border-slate-200 p-3 space-y-2 text-xs"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <span className="font-mono font-bold text-[#0F3D75] text-[11px] block">
                        {item.product.sku}
                      </span>
                      <h4 className="font-semibold text-slate-800 line-clamp-1">
                        {item.product.name}
                      </h4>
                      {item.selectedBundle && (
                        <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-[#0F3D75] border border-blue-200 mt-0.5">
                          Paket: {item.selectedBundle.name}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        {item.product.brand} · @{itemWeight} kg
                      </span>
                    </div>
                    <button
                      onClick={() => onRemoveItem(item.product.id)}
                      className="text-slate-400 hover:text-red-600 p-1"
                      title="Hapus dari keranjang"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                    <div className="flex items-center border border-slate-300 rounded bg-white">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                        className="p-1 hover:bg-slate-100 text-slate-600"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center font-mono font-semibold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                        disabled={item.quantity >= (item.selectedBundle ? item.selectedBundle.stock : item.product.stock)}
                        className="p-1 hover:bg-slate-100 disabled:opacity-30 text-slate-600"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="font-mono font-bold text-slate-900 block">
                        {formatRupiah(lineTotal)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Sub-berat: {lineWeight} kg
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer & Checkout Button */}
        {cartItems.length > 0 && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal Barang:</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              {userRole === 'BUSINESS_CUSTOMER' && (
                <div className="flex justify-between text-blue-600 font-medium">
                  <span>Diskon Pelanggan Bisnis:</span>
                  <span>-8% Applied</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>Total Berat Logistik:</span>
                <span className="font-mono font-semibold text-slate-900">
                  {totalWeightKg} kg (Dihitung per Kargo)
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                onClose();
                onProceedToCheckout();
              }}
              className="w-full py-2.5 px-4 bg-[#C81E1E] hover:bg-[#991B1B] text-white font-bold text-xs uppercase tracking-wider rounded-lg flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
            >
              <span>Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
