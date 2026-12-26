import { PAYMENT_CONFIRMATION_GRACE_MS, overdueUnpaid } from './expiry-filter.js';

it('expires unconfirmed COD orders at the deadline and bank transfers 48 hours after it', () => {
  const cutoff = new Date('2026-12-24T12:00:00.000Z');

  expect(overdueUnpaid(cutoff)).toEqual({
    paymentStatus: 'UNPAID',
    OR: [
      {
        status: 'PENDING',
        paymentMethod: 'COD',
        expiresAt: { lte: cutoff },
      },
      {
        status: { in: ['PENDING', 'CONFIRMED'] },
        paymentMethod: 'BANK_TRANSFER',
        expiresAt: {
          lte: new Date(cutoff.getTime() - PAYMENT_CONFIRMATION_GRACE_MS),
        },
      },
    ],
  });
});
