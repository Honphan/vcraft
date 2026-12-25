import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { PaymentMethod } from '../../../generated/prisma/enums.js';
import { CreateOrderDto, CreateOrderItemDto } from './create-order.dto.js';

const artworkId = '595a8d95-626d-438f-b0bd-5aa8e1f88d3d';
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

function payload(overrides: Record<string, unknown> = {}) {
  return {
    receiverName: 'Nguyễn Văn A',
    receiverPhone: '0900000000',
    deliveryAddress: 'Hà Nội',
    paymentMethod: PaymentMethod.COD,
    items: [{ artworkId, quantity: 2 }],
    ...overrides,
  };
}

function validate(body: Record<string, unknown>) {
  return pipe.transform(body, { type: 'body', metatype: CreateOrderDto });
}

describe('Checkout request DTO', () => {
  it.each([PaymentMethod.COD, PaymentMethod.BANK_TRANSFER])(
    'accepts %s and transforms nested items to their DTO class',
    async (paymentMethod) => {
      const dto = await validate(payload({ paymentMethod }));
      expect(dto).toBeInstanceOf(CreateOrderDto);
      expect(dto.items[0]).toBeInstanceOf(CreateOrderItemDto);
      expect(dto.note).toBeNull();
    },
  );

  it('trims delivery fields and note, and normalizes UUID letter case', async () => {
    const dto = await validate(
      payload({
        receiverName: '  Nguyễn  Văn A  ',
        receiverPhone: ' 0900000000 ',
        deliveryAddress: '  Hà Nội  ',
        note: '  Giao giờ hành chính  ',
        items: [{ artworkId: artworkId.toUpperCase(), quantity: 2 }],
      }),
    );
    expect(dto).toMatchObject({
      receiverName: 'Nguyễn  Văn A',
      receiverPhone: '0900000000',
      deliveryAddress: 'Hà Nội',
      note: 'Giao giờ hành chính',
      items: [{ artworkId, quantity: 2 }],
    });
  });

  it.each(['receiverName', 'receiverPhone', 'deliveryAddress'])(
    'requires a nonblank string for %s',
    async (field) => {
      for (const value of [undefined, null, '', ' \t\n ', 123, true]) {
        await expect(
          validate(payload({ [field]: value })),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    },
  );

  it.each([
    ['receiverName', 160],
    ['deliveryAddress', 400],
    ['note', 1000],
  ] as const)(
    'enforces the maximum length for %s after trimming',
    async (field, max) => {
      await expect(
        validate(payload({ [field]: ` ${'a'.repeat(max)} ` })),
      ).resolves.toHaveProperty(field, 'a'.repeat(max));
      await expect(
        validate(payload({ [field]: 'a'.repeat(max + 1) })),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it.each([
    ['0912 345 678', '0912345678'],
    ['+84 912.345.678', '+84912345678'],
    ['(024) 3825-1234', '02438251234'],
  ])('normalizes the phone number %s', async (receiverPhone, expected) => {
    await expect(validate(payload({ receiverPhone }))).resolves.toHaveProperty(
      'receiverPhone',
      expected,
    );
  });

  it.each(['khong-phai-so', '12345', '0012345678', '09123456789012'])(
    'rejects the phone number %s',
    async (receiverPhone) => {
      await expect(validate(payload({ receiverPhone }))).rejects.toBeInstanceOf(
        BadRequestException,
      );
    },
  );

  it.each([null, '', ' \t '])(
    'normalizes optional note %j to null',
    async (note) => {
      await expect(validate(payload({ note }))).resolves.toHaveProperty(
        'note',
        null,
      );
    },
  );

  it.each([123, true, [], {}])('rejects a nonstring note %j', async (note) => {
    await expect(validate(payload({ note }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it.each([undefined, null, '', 'CARD', 'cod', 1])(
    'rejects unsupported or missing payment method %j',
    async (paymentMethod) => {
      await expect(validate(payload({ paymentMethod }))).rejects.toBeInstanceOf(
        BadRequestException,
      );
    },
  );

  it.each([1, 1000])('accepts boundary item quantity %s', async (quantity) => {
    await expect(
      validate(payload({ items: [{ artworkId, quantity }] })),
    ).resolves.toMatchObject({ items: [{ quantity }] });
  });

  it.each([undefined, null, 0, -1, 1.5, 1001, '2', true])(
    'rejects invalid item quantity %j without coercion',
    async (quantity) => {
      await expect(
        validate(payload({ items: [{ artworkId, quantity }] })),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it.each([undefined, null, 'not-a-uuid', '', 123])(
    'rejects invalid artworkId %j',
    async (invalidId) => {
      await expect(
        validate(payload({ items: [{ artworkId: invalidId, quantity: 1 }] })),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it.each([
    undefined,
    null,
    {},
    'items',
    [],
    [null],
    [1],
    ['item'],
    [[{ artworkId, quantity: 1 }]],
  ])('rejects missing or malformed item collections %j', async (items) => {
    await expect(validate(payload({ items }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('accepts 20 distinct items and rejects a 21st', async () => {
    const items = Array.from({ length: 21 }, (_, index) => ({
      artworkId: `595a8d95-626d-438f-b0bd-${String(index).padStart(12, '0')}`,
      quantity: 1,
    }));
    await expect(
      validate(payload({ items: items.slice(0, 20) })),
    ).resolves.toBeInstanceOf(CreateOrderDto);
    await expect(validate(payload({ items }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects duplicate artworks even with different UUID case or quantities', async () => {
    await expect(
      validate(
        payload({
          items: [
            { artworkId, quantity: 1 },
            { artworkId: artworkId.toUpperCase(), quantity: 2 },
          ],
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([
    'buyerId',
    'workshopId',
    'unitPrice',
    'lineTotal',
    'shippingFee',
    'totalAmount',
    'status',
    'paymentStatus',
    'expiresAt',
    'idempotencyKey',
    'requestFingerprint',
  ])('rejects server-controlled or unknown body field %s', async (field) => {
    await expect(
      validate(payload({ [field]: 'client-supplied' })),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([
    'unitPrice',
    'lineTotal',
    'buyerId',
    'status',
    'paymentStatus',
    'unknown',
  ])('also rejects forbidden fields inside an item: %s', async (field) => {
    await expect(
      validate(
        payload({
          items: [{ artworkId, quantity: 1, [field]: 'client-supplied' }],
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
