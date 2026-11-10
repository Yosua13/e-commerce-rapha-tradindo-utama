import { Category, Order, Product, ProductBundle } from '../types';

export interface SalesAnalyticsSummary {
  totalRevenue: number;
  totalOrdersCount: number;
  averageOrderValue: number;
  totalCargoWeightKg: number;
  b2bOrdersCount: number;
  b2bRevenue: number;
  b2bRatioPercent: number;
  topProducts: Product[];
}

/**
 * Single-pass O(N) sales & B2B analytics computation for Admin / Manager Dashboard.
 */
export function calculateSalesAnalytics(
  orders: readonly Order[],
  products: readonly Product[],
  topLimit: number = 5
): SalesAnalyticsSummary {
  let totalRevenue = 0;
  let totalCargoWeightKg = 0;
  let b2bOrdersCount = 0;
  let b2bRevenue = 0;

  for (let i = 0; i < orders.length; i++) {
    const o = orders[i];
    totalRevenue += o.grandTotal;
    totalCargoWeightKg += o.totalWeightKg;
    if (o.userRole === 'BUSINESS_CUSTOMER') {
      b2bOrdersCount++;
      b2bRevenue += o.grandTotal;
    }
  }

  const totalOrdersCount = orders.length;
  const averageOrderValue =
    totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 0;
  const b2bRatioPercent =
    totalRevenue > 0 ? Math.round((b2bRevenue / totalRevenue) * 100) : 0;

  const topProducts = [...products]
    .sort(
      (a, b) =>
        b.totalSold * (b.price || 1_000_000) -
        a.totalSold * (a.price || 1_000_000)
    )
    .slice(0, Math.max(1, topLimit));

  return {
    totalRevenue,
    totalOrdersCount,
    averageOrderValue,
    totalCargoWeightKg: Math.round(totalCargoWeightKg * 100) / 100,
    b2bOrdersCount,
    b2bRevenue,
    b2bRatioPercent,
    topProducts,
  };
}

/**
 * Fast single-pass filter for Admin Orders Manager (`OrdersManagerView`).
 */
export function filterAdminOrders(
  orders: readonly Order[],
  statusFilter: 'ALL' | 'AWAITING_APPROVAL' | 'PROCESSING' | 'SHIPPED_CARGO',
  searchTerm: string = ''
): Order[] {
  const q = searchTerm.trim().toLowerCase();
  const hasSearch = q.length > 0;

  return orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.orderStatus !== statusFilter) {
      return false;
    }
    if (hasSearch) {
      const match =
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        Boolean(o.companyName && o.companyName.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });
}

/**
 * Serializes catalog products array into CSV text (`SKU,Nama Produk,Kategori,Harga,HargaTampil,Stok,BeratKg,Brand`).
 */
export function serializeProductsToCsv(products: readonly Product[]): string {
  const headers = 'SKU,Nama Produk,Kategori,Harga,HargaTampil,Stok,BeratKg,Brand\n';
  const rows = products
    .map(
      (p) =>
        `"${p.sku.replace(/"/g, '""')}","${p.name.replace(/"/g, '""')}","${p.categoryName.replace(/"/g, '""')}",${p.price},${p.is_price_visible},${p.stock},${p.weightKg},"${p.brand.replace(/"/g, '""')}"`
    )
    .join('\n');
  return headers + rows;
}

/**
 * Parses CSV lines (`SKU, Nama Produk, Kategori, Harga, HargaTampil, Stok, BeratKg, Brand`) into `Product[]`.
 */
export function parseCatalogCsvToProducts(
  csvText: string,
  categories: readonly Category[]
): Product[] {
  const trimmed = csvText.trim();
  const rawLines = trimmed
    ? trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0)
    : [
        '"RTU-VALV-990","Butterfly Valve Lug Type 4 Inch Carbon Steel","Pompa & Katup",2450000,true,15,8.2,"KITZ Corporation"',
      ];

  const parsed: Product[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    // Skip header row if present
    if (i === 0 && /^"?sku"?\s*,/i.test(line)) {
      continue;
    }

    // Split CSV respecting quotes
    const cols =
      line
        .match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g)
        ?.map((c) => c.replace(/^"|"$/g, '').trim()) ||
      line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());

    if (cols.length < 2) continue;

    const [
      skuRaw,
      nameRaw,
      categoryRaw = 'Pompa & Katup',
      priceRaw = '0',
      visibleRaw = 'true',
      stockRaw = '15',
      weightRaw = '5.0',
      brandRaw = 'Rapha Industrial',
    ] = cols;

    if (!skuRaw || !nameRaw) continue;

    const matchedCat =
      categories.find(
        (c) =>
          c.name.toLowerCase() === categoryRaw.toLowerCase() ||
          c.id.toLowerCase() === categoryRaw.toLowerCase()
      ) ||
      categories[1] ||
      categories[0];

    const price = Math.max(0, Number(priceRaw) || 0);
    const isPriceVisible =
      String(visibleRaw).toLowerCase() !== 'false' &&
      String(visibleRaw) !== '0';
    const stock = Math.max(0, Number(stockRaw) || 0);
    const weightKg = Math.max(0.1, Number(weightRaw) || 1.0);
    const slug = `${nameRaw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${skuRaw.toLowerCase()}`;

    parsed.push({
      id: `prod-${Date.now()}-${i}`,
      sku: skuRaw.toUpperCase(),
      name: nameRaw,
      slug,
      categoryId: matchedCat?.id || 'cat-pompa-katup',
      categoryName: matchedCat?.name || categoryRaw,
      price,
      is_price_visible: isPriceVisible,
      stock,
      minStockAlert: 10,
      weightKg,
      brand: brandRaw,
      origin: 'Jepang',
      description: `${nameRaw} — Komponen industrial terstandarisasi.`,
      specs: [{ label: 'Standar Mutu', value: 'ISO 9001 / JIS' }],
      imageUrl:
        'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
      hoverImageUrl:
        'https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?auto=format&fit=crop&w=600&q=80',
      images: [
        'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
      ],
      totalSold: 0,
      rating: 4.9,
      reviewCount: 1,
      bundles: [
        {
          id: `bun-${Date.now()}-${i}`,
          name: 'Paket Standar Unit',
          description: '1 Unit lengkap sesuai spesifikasi pabrikan.',
          price,
          weightKg,
          stock,
          includes: ['1x Unit Utama', 'Sertifikat Uji Pabrik'],
        },
      ],
      reviews: [],
      createdAt: new Date().toISOString().substring(0, 10),
    });
  }

  return parsed;
}

/**
 * Pure validation function for password changes in `ProfilePage`.
 */
export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): { valid: boolean; error?: string } {
  if (!currentPassword || !currentPassword.trim()) {
    return { valid: false, error: 'Mohon masukkan password saat ini' };
  }
  if (!newPassword || newPassword.length < 8) {
    return { valid: false, error: 'Password baru minimal 8 karakter' };
  }
  if (newPassword !== confirmPassword) {
    return {
      valid: false,
      error: 'Konfirmasi password tidak cocok dengan password baru',
    };
  }
  return { valid: true };
}

/**
 * Pure validation function for shipping address & GPS coordinates in `ProfilePage` and `CheckoutPage`.
 */
export function validateAddressInput(input: {
  recipientName?: string;
  streetAddress?: string;
  city?: string;
  phone?: string;
}): { valid: boolean; error?: string } {
  if (
    !input.recipientName?.trim() ||
    !input.streetAddress?.trim() ||
    !input.city?.trim()
  ) {
    return {
      valid: false,
      error: 'Mohon lengkapi Nama Penerima, Alamat Jalan, dan Kota',
    };
  }
  return { valid: true };
}

/**
 * Pure helper for `ProductDetailPage` gallery deduplication and active bundle resolution.
 */
export function resolveProductDetailState(
  product: Product,
  selectedBundleId?: string
): {
  selectedBundle?: ProductBundle;
  galleryImages: string[];
  basePrice: number;
  weightKg: number;
  stock: number;
} {
  const selectedBundle =
    product.bundles?.find((b) => b.id === selectedBundleId) ||
    product.bundles?.[0];

  const baseGallery =
    product.images && product.images.length > 0
      ? product.images
      : [product.imageUrl, product.hoverImageUrl || product.imageUrl];

  const variationImages = (product.bundles || [])
    .map((b) => b.imageUrl)
    .filter((url): url is string => Boolean(url));

  const galleryImages = Array.from(new Set([...baseGallery, ...variationImages]));

  return {
    selectedBundle,
    galleryImages,
    basePrice: selectedBundle ? selectedBundle.price : product.price,
    weightKg: selectedBundle ? selectedBundle.weightKg : product.weightKg,
    stock: selectedBundle ? selectedBundle.stock : product.stock,
  };
}

export interface InventoryKpiSummary {
  totalSKUs: number;
  outOfStockCount: number;
  lowStockCount: number;
  healthyCount: number;
  totalAssetValuation: number;
}

/**
 * Single-pass O(N) inventory KPI computation for `StockManagementView` (replaces 4 separate array passes).
 */
export function calculateInventorySummary(
  products: readonly Product[]
): InventoryKpiSummary {
  let outOfStockCount = 0;
  let lowStockCount = 0;
  let healthyCount = 0;
  let totalAssetValuation = 0;

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    if (p.stock <= 0) {
      outOfStockCount++;
    } else if (p.stock <= p.minStockAlert) {
      lowStockCount++;
    } else {
      healthyCount++;
    }
    const unitVal = p.is_price_visible ? p.price : 10_000_000;
    totalAssetValuation += unitVal * Math.max(0, p.stock);
  }

  return {
    totalSKUs: products.length,
    outOfStockCount,
    lowStockCount,
    healthyCount,
    totalAssetValuation,
  };
}

/**
 * Fast single-pass inventory filter by stock status and search term (`StockManagementView`).
 */
export function filterInventoryProducts(
  products: readonly Product[],
  statusFilter: 'ALL' | 'HEALTHY' | 'LOW_STOCK' | 'OUT_OF_STOCK',
  searchTerm: string = ''
): Product[] {
  const q = searchTerm.trim().toLowerCase();
  const hasSearch = q.length > 0;

  return products.filter((p) => {
    if (statusFilter === 'OUT_OF_STOCK' && p.stock > 0) return false;
    if (statusFilter === 'LOW_STOCK' && (p.stock <= 0 || p.stock > p.minStockAlert))
      return false;
    if (statusFilter === 'HEALTHY' && p.stock <= p.minStockAlert) return false;

    if (hasSearch) {
      const match =
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });
}


