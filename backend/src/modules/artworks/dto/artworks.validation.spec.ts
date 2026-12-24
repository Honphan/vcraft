import { BadRequestException, ValidationPipe } from '@nestjs/common';
import {
  AdjustArtworkInventoryDto,
  CreateArtworkDto,
  UpdateArtworkDto,
} from './artworks.dto.js';

const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

describe('Artwork sale and inventory request validation', () => {
  it('accepts sale settings and a two-decimal price', async () => {
    await expect(
      pipe.transform(
        { title: 'Tranh Đông Hồ', saleEnabled: true, displayPrice: 125000.25 },
        { type: 'body', metatype: CreateArtworkDto },
      ),
    ).resolves.toMatchObject({ saleEnabled: true, displayPrice: 125000.25 });
  });

  it('allows explicitly clearing a price while switching sales off', async () => {
    await expect(
      pipe.transform(
        { saleEnabled: false, displayPrice: null },
        { type: 'body', metatype: UpdateArtworkDto },
      ),
    ).resolves.toMatchObject({ saleEnabled: false, displayPrice: null });
  });

  it.each([null, 'true', 1])(
    'rejects invalid saleEnabled %j',
    async (saleEnabled) => {
      await expect(
        pipe.transform(
          { saleEnabled },
          { type: 'body', metatype: UpdateArtworkDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it.each([-1, 0.001, 1000000000000, NaN, Infinity, true, false, '', '   '])(
    'rejects an invalid or overflowing displayPrice %j',
    async (displayPrice) => {
      await expect(
        pipe.transform(
          { displayPrice },
          { type: 'body', metatype: UpdateArtworkDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('keeps support for numeric form prices', async () => {
    await expect(
      pipe.transform(
        { displayPrice: '125000.25' },
        { type: 'body', metatype: UpdateArtworkDto },
      ),
    ).resolves.toMatchObject({ displayPrice: 125000.25 });
  });

  it.each([CreateArtworkDto, UpdateArtworkDto])(
    'does not accept an absolute stock value in %s',
    async (metatype) => {
      await expect(
        pipe.transform(
          { title: 'Tranh Đông Hồ', stockQuantity: 99 },
          { type: 'body', metatype },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it.each([10, -10, 2147483647, -2147483647])(
    'accepts a nonzero integer inventory delta %j',
    async (delta) => {
      await expect(
        pipe.transform(
          { delta },
          { type: 'body', metatype: AdjustArtworkInventoryDto },
        ),
      ).resolves.toMatchObject({ delta });
    },
  );

  it.each([undefined, null, 0, 1.5, '10', true, 2147483648, -2147483648])(
    'rejects invalid inventory delta %j',
    async (delta) => {
      await expect(
        pipe.transform(
          { delta },
          { type: 'body', metatype: AdjustArtworkInventoryDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('rejects inventory payload fields other than delta', async () => {
    await expect(
      pipe.transform(
        { delta: 1, stockQuantity: 500, workshopId: 'another-workshop' },
        { type: 'body', metatype: AdjustArtworkInventoryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
