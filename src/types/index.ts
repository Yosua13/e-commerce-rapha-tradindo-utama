export type UserRole =
  | 'GUEST'
  | 'CUSTOMER'
  | 'BUSINESS_CUSTOMER'
  | 'SALES'
  | 'ADMIN'
  | 'MANAGER';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  companyName?: string;
  role: UserRole;
  isBusinessApproved: boolean;
  isActive?: boolean;
  createdAt?: string;
}

export interface TechnicalSpec {
  label: string;
  value: string;
}

export interface ProductBundle {
  id: string;
  name: string;
  description: string;
  price: number;
  weightKg: number;
  stock: number;
  includes: string[];
  imageUrl?: string; // Image specific to this variation/bundle
}

export interface ProductReview {
  id: string;
  userName: string;
  userCompany?: string;
  rating: number;
  date: string;
  comment: string;
  variantBought: string;
  helpfulCount: number;
  photos?: string[];
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  price: number;
  is_price_visible: boolean; // Mode 1: True -> Harga Rupiah & Cart; Mode 2: False -> WA
  stock: number;
  minStockAlert: number;
  weightKg: number;
  brand: string;
  origin: string;
  description: string;
  specs: TechnicalSpec[];
  imageUrl: string;
  hoverImageUrl?: string; // Auto toggles on grid hover!
  images: string[]; // Multiple photos for interactive gallery & zoom
  leadTimeDays?: number;
  totalSold: number;
  rating: number; // e.g. 4.9
  reviewCount: number; // e.g. 84
  bundles: ProductBundle[]; // Shopee-style bundle variants with dynamic pricing
  reviews: ProductReview[]; // Shopee-style verified buyer reviews
  warranty?: string;
  shippedFrom?: string;
  isActive?: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  parentId?: string | null;
  name: string;
  slug: string;
  iconName: string;
  imageUrl?: string;
  displayOrder?: number;
  count: number;
  children?: Category[];
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedBundle?: ProductBundle;
}

export interface ShippingAddress {
  recipientName: string;
  companyName?: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  streetAddress: string;
  postalCode: string;
  label?: string;
  lat?: string;
  lng?: string;
  note?: string;
}

export interface CargoCourier {
  id: string;
  name: string;
  code: string;
  estimatedDays: string;
  baseRatePerKg: number;
  minChargeKg: number;
  minWeightKg?: number;
  description: string;
}

export type PaymentMethod = 'QRIS' | 'VIRTUAL_ACCOUNT' | 'BANK_TRANSFER';

export type PaymentStatus =
  | 'UNPAID'
  | 'AWAITING_VERIFICATION' // Untuk Bank Transfer > Rp 10 Juta
  | 'PAID'
  | 'REJECTED';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'AWAITING_APPROVAL'
  | 'PAID'
  | 'PROCESSING'
  | 'SHIPPED_CARGO'
  | 'DELIVERED'
  | 'COMPLETED';

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
  unitWeightKg: number;
  subtotal: number;
  bundleName?: string;
  selectedBundleName?: string;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  companyName?: string;
  userRole: UserRole;
  items: OrderItem[];
  subtotal: number;
  b2bDiscount: number;
  taxAmount: number; // 11% PPN
  totalWeightKg: number;
  shippingCost: number;
  courierName: string;
  courier?: CargoCourier;
  grandTotal: number;
  shippingAddress: Readonly<ShippingAddress>;
  locked_shipping_address_jsonb?: Readonly<ShippingAddress>;
  isImmutableAddress?: boolean;
  noCancellation?: boolean;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentProofUrl?: string;
  paymentProofUploadedAt?: string;
  verifiedBy?: string;
  paidAt?: string;
  cargoTrackingNumber?: string;
  cargoShippedDate?: string;
  orderStatus: OrderStatus;
  invoiceNumber?: string;
}

export interface InvoiceDocument {
  id: string;
  orderId: string;
  invoiceNumber: string;
  orderNumber: string;
  issuedAt: string;
  pdfPath: string;
  seller: {
    companyName: string;
    npwp: string;
    address: string;
    phone: string;
    email: string;
  };
  buyer: {
    userId: string;
    name: string;
    companyName?: string;
    email: string;
    phone: string;
    role: UserRole;
    isB2B: boolean;
  };
  lockedShippingAddress: Readonly<ShippingAddress>;
  items: OrderItem[];
  subtotal: number;
  b2bDiscount: number;
  taxAmount: number;
  shippingCost: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  noCancellationPolicy: string;
}

export type StockReason =
  | 'RESTOCK'
  | 'AUDIT_CORRECTION'
  | 'DAMAGED'
  | 'RETURN'
  | 'SALES_DEDUCTION'
  | 'PHYSICAL_COUNT'
  | 'MANUAL_ADJUSTMENT';

export interface StockLog {
  id: string;
  timestamp: string;
  productId: string;
  sku: string;
  productName: string;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: StockReason;
  notes: string;
  performedBy: string;
}
