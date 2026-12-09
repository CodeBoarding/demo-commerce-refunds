# Fernbank Commerce

An executable, synthetic commerce system for demonstrating architecture review with CodeBoarding. All customers, orders and payments are fictional. No payment network or external account is contacted.

## Run

Requires Node.js 22.18 or newer for native TypeScript and SQLite support. No package installation is needed.

```
npm test
npm run demo
```

## Architecture

The Storefront uses the Checkout API. Checkout starts a refund through Refunds. Refunds validates the order, reverses the original payment through Payments, updates the order and sends a notification. Support uses the same refund operation. Finance reconciles orders against payment refunds.

Each service has a separate directory and a narrow interface. The application runs locally without credentials. The card-posting journal uses SQLite in memory by default. Pass a file path as `postingDatabase` to retain provider reports between runs. The rest of the application state is in memory.

## Product contract

- A refund returns money to the original payment method.
- The Storefront accesses money operations through Checkout.
- Repeating a refund with the same request ID must not move money twice.
- Refunds cannot exceed the amount paid or use another currency.

This repository is demonstration material, not a production payment implementation. The `feat/instant-refunds` pull request deliberately introduces regressions for a reviewer to discover. Its test suite represents the submitted change, not proof that all product requirements remain satisfied.

## Card posting updates

Run `npm run demo:posting` to issue a sample refund and inspect what its owner sees when the
card provider sends updates out of order. Issuing a refund and learning that it posted to
the card are separate operations. Provider reports are local fixtures with a refund ID,
a per-refund sequence number, and a status.

- The highest provider sequence determines the current status even if an older report arrives later.
- An exact replay is harmless. Reusing a sequence for a different status is a conflict.
- Reading a status requires a refund belonging to the customer's order. Recording a report
  never issues a refund or sends another receipt.
