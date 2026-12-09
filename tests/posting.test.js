import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createCommerce } from '../app.js';
import { RefundPostingJournal } from '../posting/refund-posting-journal.ts';

function refundFixture() {
  const app = createCommerce();
  app.orders.add({ id: 'order-1', customerId: 'alice', paymentId: 'payment-1', paidAmount: 5000, currency: 'EUR', status: 'paid' });
  const refund = app.storefront.refundOrder('alice', 'order-1', 4900, 'refund-1');
  return { app, refund };
}

test('a delayed report and a replay preserve the latest customer status and move money only once', () => {
  const { app, refund } = refundFixture();
  const read = () => app.storefront.refundPostingStatus('alice', 'order-1', refund.id);
  assert.equal(read(), 'awaiting-report');
  const posted = { refundId: refund.id, sequence: 2, status: 'posted' };
  app.payments.receivePostingReport(posted);
  app.payments.receivePostingReport({ ...posted, sequence: 1, status: 'processing' });
  app.payments.receivePostingReport(posted);
  assert.equal(read(), 'posted');
  assert.equal(app.cardGateway.listReversals().length, 1);
  assert.equal(app.notifications.list().length, 1);
  assert.equal(app.orders.get('order-1').refundedAmount, 4900);
});

test('conflicting replay is rejected and a newer correction is visible', () => {
  const { app, refund } = refundFixture();
  const posted = { refundId: refund.id, sequence: 2, status: 'posted' };
  app.payments.receivePostingReport(posted);
  assert.throws(() => app.payments.receivePostingReport({ ...posted, status: 'returned' }), /Conflicting/);
  assert.equal(app.payments.postingStatus(refund.id), 'posted');
  app.payments.receivePostingReport({ ...posted, sequence: 3, status: 'returned' });
  assert.equal(app.storefront.refundPostingStatus('alice', 'order-1', refund.id), 'returned');
});

test('the storefront checks both the account and the refund against the order', () => {
  const { app, refund } = refundFixture();
  assert.throws(() => app.storefront.refundPostingStatus('bob', 'order-1', refund.id), /unavailable/);
  assert.throws(() => app.storefront.refundPostingStatus('alice', 'order-1', 'unrelated'), /unavailable/);
});

test('invalid provider input cannot replace a valid status', () => {
  const journal = new RefundPostingJournal();
  journal.record({ refundId: 'r1', sequence: 1, status: 'processing' });
  for (const [sequence, status] of [[0, 'posted'], [1.5, 'posted'], [2, 'unknown']]) {
    assert.throws(() => journal.record({ refundId: 'r1', sequence, status }));
  }
  assert.equal(journal.latest('r1'), 'processing');
  journal.close();
});

test('separate connections and a restart retain the latest sequence for each refund', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'posting-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'reports.sqlite');
  const first = new RefundPostingJournal(path);
  const second = new RefundPostingJournal(path);
  first.record({ refundId: 'r1', sequence: 5, status: 'posted' });
  second.record({ refundId: 'r1', sequence: 2, status: 'processing' });
  second.record({ refundId: 'r2', sequence: 5, status: 'returned' });
  assert.equal(first.latest('r2'), 'returned');
  first.close();
  second.close();
  const reopened = new RefundPostingJournal(path);
  assert.equal(reopened.latest('r1'), 'posted');
  assert.equal(reopened.latest('r2'), 'returned');
  reopened.close();
});
