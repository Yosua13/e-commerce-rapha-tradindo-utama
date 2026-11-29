/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  CartItem,
  Order,
  Product,
  ProductBundle,
  StockLog,
  StockReason,
  User,
  UserRole,
} from './types';
import {
  loadPrototypeState,
  resetPrototypeState,
  savePrototypeSlice,
} from './utils/prototypeStorage';
import { lockShippingAddress, validateAndAdjustStock } from './utils/ecommerceRules';
import {
  addOrIncrementCartItem,
  filterAndSortProducts,
  removeCartItemById,
  updateCartItemQuantity,
} from './utils/catalogFilter';
import { checkCheckoutAuthGate, clientCache } from './services/apiClient';
import { StorefrontHeader } from './components/storefront/StorefrontHeader';
import { CategoryBar } from './components/storefront/CategoryBar';
import { ProductCard } from './components/storefront/ProductCard';
import { CartDrawer } from './components/storefront/CartDrawer';
import { Footer } from './components/storefront/Footer';
import { Layers, ShieldCheck } from 'lucide-react';

// Lazy-loaded heavy views & modals to minimize initial JS parse time & browser RAM footprint
const ProductDetailPage = lazy(() =>
  import('./components/storefront/ProductDetailPage').then((m) => ({
    default: m.ProductDetailPage,
  }))
);
const CheckoutPage = lazy(() =>
  import('./components/storefront/CheckoutPage').then((m) => ({
    default: m.CheckoutPage,
  }))
);
const ProfilePage = lazy(() =>
  import('./components/storefront/ProfilePage').then((m) => ({
    default: m.ProfilePage,
  }))
);
const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);
const ProductFormPage = lazy(() =>
  import('./components/admin/ProductFormPage').then((m) => ({
    default: m.ProductFormPage,
  }))
);
const QuickViewModal = lazy(() =>
  import('./components/storefront/QuickViewModal').then((m) => ({
    default: m.QuickViewModal,
  }))
);
const InvoiceModal = lazy(() =>
  import('./components/storefront/InvoiceModal').then((m) => ({
    default: m.InvoiceModal,
  }))
);
const AuthGateModal = lazy(() =>
  import('./components/storefront/AuthGateModal').then((m) => ({
    default: m.AuthGateModal,
  }))
);

const ViewLoadingFallback: React.FC = () => (
  <div className="flex-1 flex items-center justify-center py-20 text-xs font-semibold text-slate-500">
    Memuat modul...
  </div>
);

export default function App() {
  const [viewMode, setViewMode] = useState<
    | 'STOREFRONT'
    | 'PRODUCT_DETAIL'
    | 'CHECKOUT'
    | 'PROFILE'
    | 'ADMIN'
    | 'ADMIN_PRODUCT_FORM'
  >('STOREFRONT');

  // Core Prototype State (In-Memory + LocalStorage persistence for client review on Vercel)
  const initialSnapshot = useMemo(() => loadPrototypeState(), []);
  const [products, setProducts] = useState<Product[]>(initialSnapshot.products);
  const [categories] = useState(initialSnapshot.categories);
  const [orders, setOrders] = useState<Order[]>(initialSnapshot.orders);
  const [stockLogs, setStockLogs] = useState<StockLog[]>(initialSnapshot.stockLogs);
  const [users, setUsers] = useState<User[]>(initialSnapshot.users);

  // Admin Product Form State
  const [adminProductEditing, setAdminProductEditing] = useState<Product | null>(null);
  const [adminProductFormMode, setAdminProductFormMode] = useState<
    'ADD' | 'EDIT' | 'STOCK_AUDIT'
  >('ADD');

  // Active User Session
  const [currentUserId, setCurrentUserId] = useState<string>('usr-003');
  const currentUser = useMemo(
    () =>
      users.find((u) => u.id === currentUserId) || {
        id: '',
        name: 'Pengunjung (Guest)',
        email: '',
        phone: '',
        role: 'GUEST' as UserRole,
        isBusinessApproved: false,
      },
    [users, currentUserId]
  );

  // Cart State
  const [cartItems, setCartItems] = useState<CartItem[]>(initialSnapshot.cartItems);

  // Sync changes to LocalStorage so client data additions persist across refreshes
  useEffect(() => {
    savePrototypeSlice('products', products);
  }, [products]);

  useEffect(() => {
    savePrototypeSlice('orders', orders);
  }, [orders]);

  useEffect(() => {
    savePrototypeSlice('users', users);
  }, [users]);

  useEffect(() => {
    savePrototypeSlice('stockLogs', stockLogs);
  }, [stockLogs]);

  useEffect(() => {
    savePrototypeSlice('cartItems', cartItems);
  }, [cartItems]);

  const handleResetPrototypeData = useCallback(() => {
    const clean = resetPrototypeState();
    setProducts(clean.products);
    setOrders(clean.orders);
    setUsers(clean.users);
    setStockLogs(clean.stockLogs);
    setCartItems(clean.cartItems);
    clientCache.clear();
  }, []);

  // Catalog Filter & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('cat-all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [priceFilter, setPriceFilter] = useState<
    'ALL' | 'PRICE_ONLY' | 'CALL_FOR_PRICE'
  >('ALL');
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0);
  const [sortBy, setSortBy] = useState<
    'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING'
  >('POPULAR');

  // Detail View & Modals
  const [selectedProductDetail, setSelectedProductDetail] = useState<Product | null>(
    initialSnapshot.products[0] || null
  );
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthGateOpen, setIsAuthGateOpen] = useState(false);
  const [activeInvoiceOrder, setActiveInvoiceOrder] = useState<Order | null>(null);

  // Cycle role: CUSTOMER (Reguler) -> BUSINESS_CUSTOMER (B2B) -> GUEST (Redis Guest)
  const handleToggleUserRole = useCallback(() => {
    setUsers((prevUsers) =>
      prevUsers.map((u) => {
        if (u.id === currentUserId) {
          const nextRole: UserRole =
            u.role === 'CUSTOMER'
              ? 'BUSINESS_CUSTOMER'
              : u.role === 'BUSINESS_CUSTOMER'
                ? 'GUEST'
                : 'CUSTOMER';
          return {
            ...u,
            role: nextRole,
            isBusinessApproved: nextRole === 'BUSINESS_CUSTOMER',
          };
        }
        return u;
      })
    );
  }, [currentUserId]);

  // Cart Operations using pure tested functions
  const handleAddToCart = useCallback(
    (product: Product, quantity: number, bundle?: ProductBundle) => {
      if (!product.is_price_visible) return;
      setCartItems((prev) => addOrIncrementCartItem(prev, product, quantity, bundle));
      setIsCartOpen(true);
    },
    []
  );

  const handleUpdateCartQty = useCallback((productId: string, newQty: number) => {
    setCartItems((prev) => updateCartItemQuantity(prev, productId, newQty));
  }, []);

  const handleRemoveCartItem = useCallback((productId: string) => {
    setCartItems((prev) => removeCartItemById(prev, productId));
  }, []);

  // Checkout Navigation with PRD Section 4.2 Checkout Auth Gate
  const handleOpenCheckoutPage = useCallback(() => {
    setIsCartOpen(false);
    const gate = checkCheckoutAuthGate(currentUser);
    if (!gate.allowed) {
      setIsAuthGateOpen(true);
      return;
    }
    setViewMode('CHECKOUT');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentUser]);

  const handleDirectCheckout = useCallback(
    (product: Product, quantity: number, bundle?: ProductBundle) => {
      if (!product.is_price_visible) return;
      setCartItems((prev) => addOrIncrementCartItem(prev, product, quantity, bundle));
      setIsCartOpen(false);
      const gate = checkCheckoutAuthGate(currentUser);
      if (!gate.allowed) {
        setIsAuthGateOpen(true);
        return;
      }
      setViewMode('CHECKOUT');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentUser]
  );

  const handleAuthenticatedFromGate = useCallback((authenticatedUser: User) => {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === authenticatedUser.id);
      if (exists) {
        return prev.map((u) =>
          u.id === authenticatedUser.id
            ? {
                ...authenticatedUser,
                role:
                  authenticatedUser.role === 'GUEST'
                    ? 'CUSTOMER'
                    : authenticatedUser.role,
              }
            : u
        );
      }
      return [...prev, authenticatedUser];
    });
    setCurrentUserId(authenticatedUser.id);
    setIsAuthGateOpen(false);
    setViewMode('CHECKOUT');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleUpdateUserProfile = useCallback(
    (updatedUser: Partial<User>) => {
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, ...updatedUser } : u))
      );
    },
    [currentUser.id]
  );

  // Admin Actions
  const handleAddProduct = useCallback((newProduct: Product) => {
    setProducts((prev) => [newProduct, ...prev]);
    clientCache.invalidatePrefix('catalog:');
  }, []);

  const handleUpdateProduct = useCallback((updatedProduct: Product) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p))
    );
    clientCache.invalidatePrefix('catalog:');
  }, []);

  const handleDeleteProduct = useCallback((productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    clientCache.invalidatePrefix('catalog:');
  }, []);

  const handleAdjustStock = useCallback(
    (productId: string, delta: number, reason: StockReason, notes: string) => {
      setProducts((prev) =>
        prev.map((prod) => {
          if (prod.id === productId) {
            const res = validateAndAdjustStock(prod.stock, delta);
            if (res.valid) {
              const newLog: StockLog = {
                id: `log-${Date.now()}`,
                timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
                productId: prod.id,
                sku: prod.sku,
                productName: prod.name,
                delta,
                previousStock: prod.stock,
                newStock: res.newStock,
                reason,
                notes,
                performedBy: 'Admin Rapha Tradindo',
              };
              setStockLogs((prevLogs) => [newLog, ...prevLogs]);
              return { ...prod, stock: res.newStock };
            }
          }
          return prod;
        })
      );
      clientCache.invalidatePrefix('catalog:');
    },
    []
  );

  const handleOpenAdminProductForm = useCallback(
    (product: Product | null, mode: 'ADD' | 'EDIT' | 'STOCK_AUDIT') => {
      setAdminProductEditing(product);
      setAdminProductFormMode(mode);
      setViewMode('ADMIN_PRODUCT_FORM');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleSaveAdminProduct = useCallback(
    (
      savedProduct: Product,
      stockDelta?: number,
      reason?: StockReason,
      notes?: string
    ) => {
      if (
        adminProductFormMode === 'ADD' ||
        !products.some((p) => p.id === savedProduct.id)
      ) {
        handleAddProduct(savedProduct);
      } else {
        handleUpdateProduct(savedProduct);
      }

      if (stockDelta && stockDelta !== 0 && reason) {
        handleAdjustStock(
          savedProduct.id,
          stockDelta,
          reason,
          notes || 'Penyesuaian stok audit form'
        );
      }

      setViewMode('ADMIN');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [
      adminProductFormMode,
      products,
      handleAddProduct,
      handleUpdateProduct,
      handleAdjustStock,
    ]
  );

  // Order Creation from Checkout (Enforces Immutable Shipping Address & No Cancellation)
  const handleOrderCreated = useCallback((newOrder: Order) => {
    const lockedAddress = lockShippingAddress(newOrder.shippingAddress);
    const finalizedOrder: Order = {
      ...newOrder,
      shippingAddress: lockedAddress,
      locked_shipping_address_jsonb: lockedAddress,
      isImmutableAddress: true,
      noCancellation: true,
    };

    setProducts((prev) =>
      prev.map((prod) => {
        const matchedItem = finalizedOrder.items.find(
          (item) => item.productId === prod.id
        );
        if (matchedItem) {
          const nextStock = Math.max(0, prod.stock - matchedItem.quantity);
          return {
            ...prod,
            stock: nextStock,
            totalSold: prod.totalSold + matchedItem.quantity,
          };
        }
        return prod;
      })
    );

    const newLogs: StockLog[] = finalizedOrder.items.map((item) => ({
      id: `log-${Date.now()}-${item.productId}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      productId: item.productId,
      sku: item.sku,
      productName: item.name,
      delta: -item.quantity,
      previousStock: 0,
      newStock: 0,
      reason: 'SALES_DEDUCTION',
      notes: `Pengurangan otomatis transaksi ${finalizedOrder.orderNumber}`,
      performedBy: 'Sistem Transaksi E-Commerce',
    }));
    setStockLogs((prev) => [...newLogs, ...prev]);

    setOrders((prev) => [finalizedOrder, ...prev]);
    setCartItems([]);
    clientCache.invalidatePrefix('catalog:');

    setActiveInvoiceOrder(finalizedOrder);
    setViewMode('PROFILE');
  }, []);

  const handleApprovePayment = useCallback((orderId: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              paymentStatus: 'PAID',
              orderStatus: 'PROCESSING',
            }
          : o
      )
    );
  }, []);

  const handleUpdateTrackingNumber = useCallback(
    (orderId: string, trackingNumber: string) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                cargoTrackingNumber: trackingNumber,
                orderStatus: 'SHIPPED_CARGO',
                cargoShippedDate: new Date().toISOString().substring(0, 10),
              }
            : o
        )
      );
    },
    []
  );

  const handleUpdateUserRole = useCallback((userId: string, newRole: UserRole) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              role: newRole,
              isBusinessApproved: newRole === 'BUSINESS_CUSTOMER',
            }
          : u
      )
    );
  }, []);

  // Memoized Catalog Filter & Sort (Single-Pass O(N) over 600+ SKUs)
  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        searchQuery,
        selectedCategoryId,
        inStockOnly,
        priceFilter,
        minRatingFilter,
        sortBy,
      }),
    [
      products,
      searchQuery,
      selectedCategoryId,
      inStockOnly,
      priceFilter,
      minRatingFilter,
      sortBy,
    ]
  );

  const selectedCategoryObj = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || categories[0],
    [categories, selectedCategoryId]
  );

  const handleOpenProductDetail = useCallback((p: Product) => {
    setSelectedProductDetail(p);
    setViewMode('PRODUCT_DETAIL');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col antialiased">
      <Suspense fallback={<ViewLoadingFallback />}>
        {viewMode === 'ADMIN_PRODUCT_FORM' ? (
          <ProductFormPage
            productToEdit={adminProductEditing}
            mode={adminProductFormMode}
            categories={categories}
            stockLogs={stockLogs}
            onBackToAdmin={() => setViewMode('ADMIN')}
            onSaveProduct={handleSaveAdminProduct}
          />
        ) : viewMode === 'ADMIN' ? (
          <AdminDashboard
            products={products}
            categories={categories}
            stockLogs={stockLogs}
            orders={orders}
            users={users}
            onSwitchToStore={() => setViewMode('STOREFRONT')}
            onAdjustStock={handleAdjustStock}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onApprovePayment={handleApprovePayment}
            onUpdateTrackingNumber={handleUpdateTrackingNumber}
            onUpdateUserRole={handleUpdateUserRole}
            onViewInvoice={(ord) => setActiveInvoiceOrder(ord)}
            onOpenProductForm={handleOpenAdminProductForm}
            onResetPrototypeData={handleResetPrototypeData}
          />
        ) : viewMode === 'CHECKOUT' ? (
          <>
            <StorefrontHeader
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              currentUser={currentUser}
              onToggleUserRole={handleToggleUserRole}
              cartItems={cartItems}
              onOpenCart={() => setIsCartOpen(true)}
              onSwitchToAdmin={() => setViewMode('ADMIN')}
              onOpenProfile={() => setViewMode('PROFILE')}
            />
            <CheckoutPage
              cartItems={cartItems}
              currentUser={currentUser}
              onBackToCart={() => setViewMode('STOREFRONT')}
              onOrderCreated={handleOrderCreated}
            />
            <Footer />
          </>
        ) : viewMode === 'PROFILE' ? (
          <>
            <StorefrontHeader
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              currentUser={currentUser}
              onToggleUserRole={handleToggleUserRole}
              cartItems={cartItems}
              onOpenCart={() => setIsCartOpen(true)}
              onSwitchToAdmin={() => setViewMode('ADMIN')}
              onOpenProfile={() => setViewMode('PROFILE')}
            />
            <ProfilePage
              currentUser={currentUser}
              onUpdateUser={handleUpdateUserProfile}
              orders={orders}
              onBackToStore={() => setViewMode('STOREFRONT')}
              onViewInvoice={(ord) => setActiveInvoiceOrder(ord)}
            />
            <Footer />
          </>
        ) : viewMode === 'PRODUCT_DETAIL' && selectedProductDetail ? (
          <>
            <StorefrontHeader
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              currentUser={currentUser}
              onToggleUserRole={handleToggleUserRole}
              cartItems={cartItems}
              onOpenCart={() => setIsCartOpen(true)}
              onSwitchToAdmin={() => setViewMode('ADMIN')}
              onOpenProfile={() => setViewMode('PROFILE')}
            />
            <ProductDetailPage
              product={selectedProductDetail}
              userRole={currentUser.role}
              onBackToCatalog={() => setViewMode('STOREFRONT')}
              onAddToCart={handleAddToCart}
              onDirectCheckout={handleDirectCheckout}
            />
            <Footer />
          </>
        ) : (
          <>
            <StorefrontHeader
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              currentUser={currentUser}
              onToggleUserRole={handleToggleUserRole}
              cartItems={cartItems}
              onOpenCart={() => setIsCartOpen(true)}
              onSwitchToAdmin={() => setViewMode('ADMIN')}
              onOpenProfile={() => setViewMode('PROFILE')}
            />

            <CategoryBar
              categories={categories}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              inStockOnly={inStockOnly}
              onToggleInStockOnly={() => setInStockOnly((v) => !v)}
              priceFilter={priceFilter}
              onChangePriceFilter={setPriceFilter}
              minRatingFilter={minRatingFilter}
              onToggleMinRating={setMinRatingFilter}
              sortBy={sortBy}
              onChangeSortBy={setSortBy}
              onResetFilters={() => {
                setSelectedCategoryId('cat-all');
                setInStockOnly(false);
                setPriceFilter('ALL');
                setMinRatingFilter(0);
                setSortBy('POPULAR');
                setSearchQuery('');
              }}
            />

            <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-12 flex-1 space-y-4">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-extrabold text-[#0F3D75] uppercase tracking-wide">
                    {selectedCategoryObj.name}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500 font-mono">
                    {filteredProducts.length} Produk Tersedia
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500">
                  {currentUser.role === 'BUSINESS_CUSTOMER' && (
                    <span className="flex items-center gap-1 font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                      Tarif Grosir B2B (-8%) Aktif
                    </span>
                  )}
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white p-12 rounded-xl border border-slate-200 text-center space-y-3">
                  <Layers className="w-10 h-10 text-slate-300 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-800">
                    Tidak Ada Produk yang Sesuai Filter
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Coba ubah kata kunci pencarian atau matikan filter stok dan rating.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      userRole={currentUser.role}
                      onOpenQuickView={setQuickViewProduct}
                      onOpenFullDetail={handleOpenProductDetail}
                    />
                  ))}
                </div>
              )}
            </div>

            <Footer />
          </>
        )}

        {quickViewProduct && (
          <QuickViewModal
            product={quickViewProduct}
            userRole={currentUser.role}
            onClose={() => setQuickViewProduct(null)}
            onAddToCart={handleAddToCart}
            onOpenFullDetail={(p) => {
              setQuickViewProduct(null);
              handleOpenProductDetail(p);
            }}
          />
        )}

        {activeInvoiceOrder && (
          <InvoiceModal
            order={activeInvoiceOrder}
            onClose={() => setActiveInvoiceOrder(null)}
          />
        )}

        {isAuthGateOpen && (
          <AuthGateModal
            isOpen={isAuthGateOpen}
            onClose={() => setIsAuthGateOpen(false)}
            onAuthenticated={handleAuthenticatedFromGate}
            existingUsers={users}
          />
        )}
      </Suspense>

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        userRole={currentUser.role}
        onUpdateQuantity={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={handleOpenCheckoutPage}
      />
    </div>
  );
}
