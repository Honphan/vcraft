import { RfqStatus } from '../../generated/prisma/enums.js';
import {
  assertTransition,
  canTransition,
  InvalidRfqTransitionError,
  nextStatuses,
  RFQ_TRANSITIONS,
  timestampFieldFor,
} from './rfq-state-machine.js';

describe('RFQ state machine', () => {
  it('đi hết luồng chính theo đúng thứ tự', () => {
    const happyPath = [
      RfqStatus.DRAFT,
      RfqStatus.SENT,
      RfqStatus.BIDDING,
      RfqStatus.ACCEPTED,
      RfqStatus.IN_PRODUCTION,
      RfqStatus.DELIVERED,
    ];
    for (let i = 0; i < happyPath.length - 1; i++) {
      expect(canTransition(happyPath[i], happyPath[i + 1])).toBe(true);
    }
  });

  it('không cho nhảy cóc hoặc đi lùi', () => {
    expect(canTransition(RfqStatus.DRAFT, RfqStatus.ACCEPTED)).toBe(false);
    expect(canTransition(RfqStatus.BIDDING, RfqStatus.SENT)).toBe(false);
    expect(canTransition(RfqStatus.DELIVERED, RfqStatus.IN_PRODUCTION)).toBe(
      false,
    );
  });

  it('huỷ được cả khi đang sản xuất, nhưng không huỷ sau khi giao', () => {
    expect(canTransition(RfqStatus.ACCEPTED, RfqStatus.CANCELLED)).toBe(true);
    expect(canTransition(RfqStatus.IN_PRODUCTION, RfqStatus.CANCELLED)).toBe(
      true,
    );
    expect(canTransition(RfqStatus.DELIVERED, RfqStatus.CANCELLED)).toBe(false);
  });

  it('DELIVERED và CANCELLED là trạng thái cuối', () => {
    expect(nextStatuses(RfqStatus.DELIVERED)).toEqual([]);
    expect(nextStatuses(RfqStatus.CANCELLED)).toEqual([]);
  });

  it('khai báo đủ mọi trạng thái', () => {
    expect(Object.keys(RFQ_TRANSITIONS).sort()).toEqual(
      Object.values(RfqStatus).sort(),
    );
  });

  it('assertTransition ném lỗi 409 khi chuyển sai', () => {
    expect(() =>
      assertTransition(RfqStatus.DRAFT, RfqStatus.DELIVERED),
    ).toThrow(InvalidRfqTransitionError);
    expect(() =>
      assertTransition(RfqStatus.DRAFT, RfqStatus.SENT),
    ).not.toThrow();
  });

  it('ghi đúng cột thời gian', () => {
    expect(timestampFieldFor(RfqStatus.SENT)).toBe('sentAt');
    expect(timestampFieldFor(RfqStatus.ACCEPTED)).toBe('acceptedAt');
    expect(timestampFieldFor(RfqStatus.DELIVERED)).toBe('deliveredAt');
    expect(timestampFieldFor(RfqStatus.BIDDING)).toBeNull();
  });
});
