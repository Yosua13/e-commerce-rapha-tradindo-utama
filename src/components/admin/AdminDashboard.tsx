import React, { useState } from 'react';
import { 
  Boxes, 
  BarChart3, 
  ShoppingCart, 
  Package, 
  Users, 
  Store, 
  ShieldAlert, 
  RotateCcw
} from 'lucide-react';
import { Product, StockLog, Order, User, StockReason, UserRole } from '../../types';
import { StockManagementView } from './StockManagementView';
import { SalesAnalyticsView } from './SalesAnalyticsView';
import { OrdersManagerView } from './OrdersManagerView';
import { CatalogManagerView } from './CatalogManagerView';
import { CustomersManagerView } from './CustomersManagerView';

interface AdminDashboardProps {
  products: Product[];
  categories: any[];
  stockLogs: StockLog[];
  orders: Order[];
  users: User[];
  onSwitchToStore: () => void;
  onAdjustStock: (productId: string, delta: number, reason: StockReason, notes: string) => void;
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onApprovePayment: (orderId: string) => void;
  onUpdateTrackingNumber: (orderId: string, trackingNumber: string) => void;
  onUpdateUserRole: (userId: string, newRole: UserRole) => void;
  onViewInvoice: (order: Order) => void;
  onOpenProductForm?: (product: Product | null, mode: 'ADD' | 'EDIT' | 'STOCK_AUDIT') => void;
  onResetPrototypeData?: () => void;
}

export type AdminTab = 'STOCK' | 'ANALYTICS' | 'ORDERS' | 'CATALOG' | 'CUSTOMERS';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  products,
  categories,
  stockLogs,
  orders,
  users,
  onSwitchToStore,
  onAdjustStock,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onApprovePayment,
  onUpdateTrackingNumber,
  onUpdateUserRole,
  onViewInvoice,
  onOpenProductForm,
  onResetPrototypeData,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('STOCK');

  // Count pending verifications & low stock items
  const pendingVerifications = orders.filter((o) => o.paymentStatus === 'AWAITING_VERIFICATION').length;
  const lowStockCount = products.filter((p) => p.stock <= p.minStockAlert).length;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* PrestaShop Minimalist Header */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Brand & Breadcrumb */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-[#0F3D75] border border-blue-500/30 flex items-center justify-center font-bold text-white text-xs">
              PS
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold tracking-tight text-white hidden sm:inline">
                RAPHA ADMIN
              </span>
              <span className="text-slate-500 hidden sm:inline">/</span>
              <span className="text-blue-300 font-medium">
                {activeTab === 'STOCK' && 'Manajemen Stok'}
                {activeTab === 'ANALYTICS' && 'Analitik Penjualan'}
                {activeTab === 'ORDERS' && 'Pesanan & Verifikasi Bank'}
                {activeTab === 'CATALOG' && 'Katalog Produk'}
                {activeTab === 'CUSTOMERS' && 'Pengguna & B2B'}
              </span>
            </div>
          </div>

          {/* Right Action: Badges & Switch to Storefront */}
          <div className="flex items-center gap-3">
            {pendingVerifications > 0 && (
              <button
                onClick={() => setActiveTab('ORDERS')}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/20 border border-amber-500/40 text-amber-300 rounded text-xs font-semibold hover:bg-amber-500/30 transition-colors"
                title={`${pendingVerifications} Pembayaran > 10 Juta menunggu verifikasi`}
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                <span>{pendingVerifications} Verifikasi Bank</span>
              </button>
            )}

            {lowStockCount > 0 && (
              <button
                onClick={() => setActiveTab('STOCK')}
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-red-500/20 border border-red-500/40 text-red-300 rounded text-xs font-semibold hover:bg-red-500/30 transition-colors"
                title={`${lowStockCount} SKU stok menipis/habis`}
              >
                <Boxes className="w-3.5 h-3.5 text-red-400" />
                <span>{lowStockCount} Stok Menipis</span>
              </button>
            )}

            {onResetPrototypeData && (
              <button
                onClick={onResetPrototypeData}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded text-xs font-medium transition-colors cursor-pointer"
                title="Kembalikan data produk, stok, dan pesanan ke data awal demo"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-300" />
                <span className="hidden sm:inline">Reset Data Demo</span>
              </button>
            )}

            <button
              onClick={onSwitchToStore}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#C81E1E] hover:bg-[#991B1B] text-white rounded text-xs font-semibold transition-colors shadow-xs"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Lihat Katalog Toko</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation Bar (PrestaShop Sub-nav) */}
        <div className="bg-slate-800 border-t border-slate-700/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto py-1">
            <button
              onClick={() => setActiveTab('STOCK')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === 'STOCK'
                  ? 'bg-[#0F3D75] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Manajemen Stok Intuitif</span>
            </button>

            <button
              onClick={() => setActiveTab('ANALYTICS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === 'ANALYTICS'
                  ? 'bg-[#0F3D75] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Analitik Penjualan</span>
            </button>

            <button
              onClick={() => setActiveTab('ORDERS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === 'ORDERS'
                  ? 'bg-[#0F3D75] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Pesanan &amp; Verifikasi Transfer</span>
              {pendingVerifications > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-400" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('CATALOG')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === 'CATALOG'
                  ? 'bg-[#0F3D75] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Katalog &amp; SKU</span>
            </button>

            <button
              onClick={() => setActiveTab('CUSTOMERS')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === 'CUSTOMERS'
                  ? 'bg-[#0F3D75] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Pelanggan &amp; B2B</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {activeTab === 'STOCK' && (
          <StockManagementView
            products={products}
            stockLogs={stockLogs}
            onAdjustStock={onAdjustStock}
            onOpenProductForm={onOpenProductForm}
          />
        )}

        {activeTab === 'ANALYTICS' && (
          <SalesAnalyticsView
            orders={orders}
            products={products}
          />
        )}

        {activeTab === 'ORDERS' && (
          <OrdersManagerView
            orders={orders}
            onApprovePayment={onApprovePayment}
            onUpdateTrackingNumber={onUpdateTrackingNumber}
            onViewInvoice={onViewInvoice}
          />
        )}

        {activeTab === 'CATALOG' && (
          <CatalogManagerView
            products={products}
            categories={categories}
            onAddProduct={onAddProduct}
            onUpdateProduct={onUpdateProduct}
            onDeleteProduct={onDeleteProduct}
            onOpenProductForm={onOpenProductForm}
          />
        )}

        {activeTab === 'CUSTOMERS' && (
          <CustomersManagerView
            users={users}
            onUpdateUserRole={onUpdateUserRole}
          />
        )}
      </main>
    </div>
  );
};
