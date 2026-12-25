import { PAYMENT_CONFIRMATION_GRACE_MS, overdueUnpaid } from './expiry-filter.js';

it('expires unconfirmed orders after 24 hours and bank transfers 48 hours after the payment deadline', () => {
  const cutoff = new Date('2026-12-24T12:00:00.000Z');

  expect(overdueUnpaid(cutoff)).toEqual({
    paymentStatus: 'UNPAID',
    OR: [
      { status: 'PENDING', expiresAt: { lte: cutoff } },
      {
        status: 'CONFIRMED',
        paymentMethod: 'BANK_TRANSFER',
        expiresAt: {
          lte: new Date(cutoff.getTime() - PAYMENT_CONFIRMATION_GRACE_MS),
        },
      },
    ],
  });
});
