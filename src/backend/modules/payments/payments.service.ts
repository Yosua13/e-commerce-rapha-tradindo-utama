import { InvoiceDocument, Order, PaymentMethod } from '../../../types';
import {
  DIGITAL_PAYMENT_MAX_LIMIT,
  isDigitalPaymentAllowed,
} from '../../../utils/ecommerceRules';
import { REDIS_TTL, RedisCacheEngine, redisCache } from '../../cache/redisCache';
import { DatabaseRepository, dbRepo } from '../../db/repository';
import { OrdersService, ordersService } from '../orders/orders.service';

export interface CreateDigitalPaymentResult {
  orderId: string;
  orderNumber: string;
  paymentMethod: 'QRIS' | 'VIRTUAL_ACCOUNT';
  amount: number;
  paymentReference: string;
  expiresAt: string;
  idempotencyLockKey: string;
}

export interface PaymentWebhookPayload {
  orderId: string;
  paymentReference?: string;
  status: 'SUCCESS' | 'FAILED';
  paidAmount?: number;
}

/**
 * Module 4: Pembayaran Berjenjang (Payment Module — Rule Rp 10 Juta & Redis Idempotency Lock)
 * Ref: Desain_End_to_End Section 4.4 & PRD Section 4.4
 */
export class PaymentsService {
  constructor(
    private readonly repo: DatabaseRepository = dbRepo,
    private readonly cache: RedisCacheEngine = redisCache,
    private readonly orders: OrdersService = ordersService
  ) {}

  /**
   * POST /api/v1/payments/create-digital
   * Enforces Rule Rp 10 Juta:
   * - Grand Total <= Rp 10.000.000: QRIS & Virtual Account allowed.
   * - Grand Total > Rp 10.000.000: Digital payment locked! Must use manual Bank Transfer.
   * Uses Redis Idempotency Lock (`lock:payment:{order_id}`) for 10 seconds to prevent duplicate billing.
   */
  public createDigitalPayment(
    orderId: string,
    method: PaymentMethod = 'QRIS'
  ): CreateDigitalPaymentResult {
    const order = this.repo.getOrderById(orderId);
    if (!order) {
      throw new Error(`Pesanan ${orderId} tidak ditemukan.`);
    }

    if (!isDigitalPaymentAllowed(order.grandTotal)) {
      throw new Error(
        `Tagihan Rp ${order.grandTotal.toLocaleString('id-ID')} melebihi batas Rp ${DIGITAL_PAYMENT_MAX_LIMIT.toLocaleString('id-ID')}. Opsi QRIS/Virtual Account dikunci; wajib menggunakan Transfer Bank manual.`
      );
    }

    if (method === 'BANK_TRANSFER') {
      throw new Error('Gunakan endpoint upload-proof untuk metode Transfer Bank manual.');
    }

    // Acquire Redis Idempotency Lock (10 seconds)
    const acquired = this.cache.acquireIdempotencyLock(
      order.id,
      REDIS_TTL.PAYMENT_IDEMPOTENCY_LOCK
    );
    if (!acquired) {
      throw new Error(
        `Idempotency Lock aktif (lock:payment:${order.id}): Permintaan pembayaran sedang diproses, mohon tunggu 10 detik.`
      );
    }

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      paymentMethod: method,
      amount: order.grandTotal,
      paymentReference: `PG-${method}-${order.id}-${Date.now()}`,
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      idempotencyLockKey: `lock:payment:${order.id}`,
    };
  }

  /**
   * POST /api/v1/payments/webhook
   * Processes automated Payment Gateway webhook with Redis Idempotency Lock (`lock:payment:{order_id}`).
   * Prevents duplicate invoice issuance when webhook is sent multiple times consecutively.
   */
  public processWebhook(payload: PaymentWebhookPayload): {
    order: Order;
    invoice?: InvoiceDocument;
    idempotentSkip: boolean;
  } {
    const order = this.repo.getOrderById(payload.orderId);
    if (!order) {
      throw new Error(`Pesanan ${payload.orderId} tidak ditemukan.`);
    }

    // Check Redis Idempotency Lock for webhook deduplication
    const webhookLockId = `webhook:${order.id}`;
    const lockAcquired = this.cache.acquireIdempotencyLock(
      webhookLockId,
      REDIS_TTL.PAYMENT_IDEMPOTENCY_LOCK
    );

    if (!lockAcquired || order.paymentStatus === 'PAID') {
      const existingInvoice = this.repo.getInvoiceByOrderId(order.id) || undefined;
      return {
        order,
        invoice: existingInvoice,
        idempotentSkip: true,
      };
    }

    if (payload.status === 'FAILED') {
      const rejectedOrder: Order = {
        ...order,
        paymentStatus: 'REJECTED',
      };
      this.repo.saveOrder(rejectedOrder);
      return {
        order: rejectedOrder,
        idempotentSkip: false,
      };
    }

    const paidOrder: Order = {
      ...order,
      paymentStatus: 'PAID',
      orderStatus: 'PROCESSING',
      paidAt: new Date().toISOString(),
    };
    this.repo.saveOrder(paidOrder);

    // Automatically generate official PDF Invoice once PAID
    const invoice = this.orders.generateInvoice(paidOrder.id);
    paidOrder.invoiceNumber = invoice.invoiceNumber;
    this.repo.saveOrder(paidOrder);

    return {
      order: paidOrder,
      invoice,
      idempotentSkip: false,
    };
  }

  /**
   * POST /api/v1/payments/:orderId/upload-proof
   * Uploads manual Bank Transfer proof (required for transactions > Rp 10.000.000).
   */
  public uploadTransferProof(orderId: string, proofUrl: string): Order {
    const order = this.repo.getOrderById(orderId);
    if (!order) {
      throw new Error(`Pesanan ${orderId} tidak ditemukan.`);
    }

    const cleanUrl = String(proofUrl || '').trim();
    if (!cleanUrl) {
      throw new Error('URL atau file bukti transfer wajib dilampirkan.');
    }

    const updatedOrder: Order = {
      ...order,
      paymentMethod: 'BANK_TRANSFER',
      paymentStatus: 'AWAITING_VERIFICATION',
      orderStatus: 'AWAITING_APPROVAL',
      paymentProofUrl: cleanUrl,
      paymentProofUploadedAt: new Date().toISOString(),
    };

    return this.repo.saveOrder(updatedOrder);
  }
}

export const paymentsService = new PaymentsService();

