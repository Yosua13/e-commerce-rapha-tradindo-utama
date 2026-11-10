import {
  pgTable,
  pgEnum,
  varchar,
  text,
  integer,
  boolean,
  numeric,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { ShippingAddress, TechnicalSpec } from '../../types';

/**
 * PRD v2 Section 3 & Section 6:
 * PostgreSQL 16 + Drizzle ORM Schema (Optimized for PgBouncer Transaction Pooling)
 */
export const userRoleEnum = pgEnum('user_role', [
  'CUSTOMER',
  'BUSINESS_CUSTOMER',
  'SALES',
  'ADMIN',
  'MANAGER',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'PENDING_PAYMENT',
  'AWAITING_APPROVAL',
  'PAID',
  'PROCESSING',
  'SHIPPED_CARGO',
  'DELIVERED',
  'COMPLETED',
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'QRIS',
  'VIRTUAL_ACCOUNT',
  'BANK_TRANSFER',
]);

export const usersTable = pgTable(
  'users',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    companyName: varchar('company_name', { length: 255 }),
    role: userRoleEnum('role').default('CUSTOMER').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('users_email_unique_idx').on(table.email),
    uniqueIndex('users_phone_unique_idx').on(table.phone),
  ]
);

export const categoriesTable = pgTable(
  'categories',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    parentId: varchar('parent_id', { length: 64 }),
    name: varchar('name', { length: 255 }).notNull(),
    slug: varchar('slug', { length: 255 }).notNull(),
    iconUrl: varchar('icon_url', { length: 512 }),
    displayOrder: integer('display_order').default(0).notNull(),
  },
  (table) => [uniqueIndex('categories_slug_unique_idx').on(table.slug)]
);

export const productsTable = pgTable(
  'products',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    categoryId: varchar('category_id', { length: 64 })
      .notNull()
      .references(() => categoriesTable.id),
    sku: varchar('sku', { length: 64 }).notNull(),
    name: varchar('name', { length: 512 }).notNull(),
    slug: varchar('slug', { length: 512 }).notNull(),
    price: integer('price').default(0).notNull(),
    isPriceVisible: boolean('is_price_visible').default(true).notNull(),
    weightKg: numeric('weight_kg', { precision: 10, scale: 2 }).default('1.00').notNull(),
    specsJsonb: jsonb('specs_jsonb').$type<TechnicalSpec[]>().default([]).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
  },
  (table) => [
    uniqueIndex('products_sku_unique_idx').on(table.sku),
    uniqueIndex('products_slug_unique_idx').on(table.slug),
    index('products_category_idx').on(table.categoryId),
    index('products_specs_gin_idx').using('gin', table.specsJsonb),
  ]
);

export const cartItemsTable = pgTable(
  'cart_items',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    userId: varchar('user_id', { length: 64 })
      .notNull()
      .references(() => usersTable.id),
    productId: varchar('product_id', { length: 64 })
      .notNull()
      .references(() => productsTable.id),
    quantity: integer('quantity').default(1).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('cart_items_user_idx').on(table.userId)]
);

export const ordersTable = pgTable(
  'orders',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    orderNumber: varchar('order_number', { length: 64 }).notNull(),
    userId: varchar('user_id', { length: 64 })
      .notNull()
      .references(() => usersTable.id),
    lockedShippingAddressJsonb: jsonb('locked_shipping_address_jsonb')
      .$type<ShippingAddress>()
      .notNull(),
    subtotal: integer('subtotal').notNull(),
    shippingCost: integer('shipping_cost').notNull(),
    grandTotal: integer('grand_total').notNull(),
    status: orderStatusEnum('status').default('PENDING_PAYMENT').notNull(),
  },
  (table) => [
    uniqueIndex('orders_order_number_unique_idx').on(table.orderNumber),
    index('orders_user_idx').on(table.userId),
  ]
);

export const paymentsTable = pgTable(
  'payments',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    orderId: varchar('order_id', { length: 64 })
      .notNull()
      .references(() => ordersTable.id),
    paymentMethod: paymentMethodEnum('payment_method').notNull(),
    amount: integer('amount').notNull(),
    transferProofUrl: text('transfer_proof_url'),
    verifiedBy: varchar('verified_by', { length: 64 }),
    paidAt: timestamp('paid_at'),
  },
  (table) => [index('payments_order_idx').on(table.orderId)]
);

export const invoicesTable = pgTable(
  'invoices',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    orderId: varchar('order_id', { length: 64 })
      .notNull()
      .references(() => ordersTable.id),
    invoiceNumber: varchar('invoice_number', { length: 64 }).notNull(),
    pdfPath: text('pdf_path').notNull(),
    issuedAt: timestamp('issued_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('invoices_invoice_number_unique_idx').on(table.invoiceNumber),
    uniqueIndex('invoices_order_unique_idx').on(table.orderId),
  ]
);

/**
 * PgBouncer Connection Pool Configuration (Section 2 of Design Doc):
 * Max 15 physical PostgreSQL connections serving up to 500 concurrent client requests via Transaction Pooling.
 */
export const PGBOUNCER_POOL_CONFIG = {
  maxPhysicalConnections: 15,
  maxClientConnections: 500,
  poolMode: 'transaction' as const,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 2_000,
  statementTimeoutMillis: 5_000,
};

