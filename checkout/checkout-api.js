import { OrderRepository } from '../orders/order-repository.js';
import { RefundService } from '../refunds/refund-service.js';
import { PaymentService } from '../payments/payment-service.js';

export class CheckoutApi {
  constructor(orders = new OrderRepository(), refunds = new RefundService(), payments = new PaymentService()) {
    this.orders = orders;
    this.refunds = refunds;
    this.payments = payments;
  }

  requestRefund(customerId, request) {
    const order = this.orders.get(request.orderId);
    if (order.customerId !== customerId) throw new Error('Order belongs to another customer');
    return this.refunds.issueRefund(request);
  }

  refundPostingStatus(customerId, orderId, refundId) {
    const order = this.orders.get(orderId);
    if (order.customerId !== customerId || !order.refundIds.includes(refundId)) {
      throw new Error('Refund unavailable for this account');
    }
    return this.payments.postingStatus(refundId);
  }

  accountSummary(customerId) {
    const orders = this.orders.list().filter(order => order.customerId === customerId);
    const cardRefunds = orders.flatMap(order => this.payments.refundsForOrder(order));
    return { customerId, orders, cardRefunds, storeCredit: 0 };
  }
}
