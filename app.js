import { OrderRepository } from './orders/order-repository.js';
import { RefundPostingJournal } from './posting/refund-posting-journal.ts';
import { CardGateway } from './payments/card-gateway.js';
import { PaymentService } from './payments/payment-service.js';
import { RefundPolicy } from './refunds/refund-policy.js';
import { RefundService } from './refunds/refund-service.js';
import { NotificationService } from './notifications/notification-service.js';
import { CheckoutApi } from './checkout/checkout-api.js';
import { StorefrontAccount } from './storefront/account-page.js';
import { SupportConsole } from './support/refund-console.js';
import { FinanceExport } from './finance/reconciliation.js';

export function createCommerce({ postingDatabase = ':memory:' } = {}) {
  const orders = new OrderRepository();
  const cardGateway = new CardGateway();
  const payments = new PaymentService(cardGateway, new RefundPostingJournal(postingDatabase));
  const notifications = new NotificationService();
  const refunds = new RefundService(orders, payments, new RefundPolicy(), notifications);
  const checkout = new CheckoutApi(orders, refunds, payments);
  const storefront = new StorefrontAccount(checkout);
  const support = new SupportConsole(refunds);
  const finance = new FinanceExport(orders, payments);
  return { orders, cardGateway, payments, notifications, refunds, checkout, storefront, support, finance };
}
