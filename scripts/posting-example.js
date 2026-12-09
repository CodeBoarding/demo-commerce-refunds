import { createCommerce } from '../app.js';

const app = createCommerce();
const customer = 'sample-customer';
const order = 'sample-order';
app.orders.add({ id: order, customerId: customer, paymentId: 'payment-1', paidAmount: 4900, currency: 'EUR', status: 'paid' });
const refund = app.storefront.refundOrder(customer, order, 4900, 'request-1');

function printStatus(label) {
  console.log(label, '→', app.storefront.refundPostingStatus(customer, order, refund.id));
}

printStatus('Refund issued');
for (const [sequence, status] of [[2, 'posted'], [1, 'processing'], [2, 'posted']]) {
  app.payments.receivePostingReport({ refundId: refund.id, sequence, status });
  printStatus(`Provider report ${sequence} (${status})`);
}
console.log('Card reversals:', app.cardGateway.listReversals().length);
