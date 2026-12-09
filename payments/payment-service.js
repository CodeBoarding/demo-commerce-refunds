import { CardGateway } from './card-gateway.js';
import { RefundPostingJournal } from '../posting/refund-posting-journal.ts';

export class PaymentService {
  constructor(cardGateway = new CardGateway(), postingJournal = new RefundPostingJournal()) {
    this.cardGateway = cardGateway;
    this.postingJournal = postingJournal;
  }

  receivePostingReport(report) {
    this.postingJournal.record(report);
  }

  postingStatus(refundId) {
    return this.postingJournal.latest(refundId);
  }

  refundOriginalPayment(order, amount, requestId) {
    return this.cardGateway.reverseCharge({ paymentId: order.paymentId, amount, currency: order.currency, requestId });
  }

  refundsForOrder(order) {
    return this.cardGateway.listReversals().filter(refund => refund.paymentId === order.paymentId);
  }
}
