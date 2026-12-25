import {
  Matches,
  registerDecorator,
  ValidateIf,
  type ValidationOptions,
} from 'class-validator';

/** Số nguyên lớn nhất của cột INTEGER trong PostgreSQL. */
export const MAX_INT = 2_147_483_647;
/** Trần nghiệp vụ cho số lượng của một yêu cầu báo giá hoặc một lô. */
export const MAX_QUANTITY = 1_000_000;

/**
 * Trường được phép bỏ qua nhưng không được gửi null.
 * Dùng cho cột NOT NULL; `@IsOptional()` cho null đi qua và gây lỗi ở database.
 */
export const IsOmittable = () =>
  ValidateIf((_object, value: unknown) => value !== undefined);

/** Dùng với `@Transform(trim)`. */
export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Bcrypt chỉ đọc 72 byte đầu, nên phải đếm byte thay vì đếm ký tự. */
export const MaxBytes = (max: number, options?: ValidationOptions) =>
  function (target: object, propertyName: string) {
    registerDecorator({
      name: 'maxBytes',
      target: target.constructor,
      propertyName,
      constraints: [max],
      options: {
        message: `${propertyName} không được dài quá ${max} byte`,
        ...options,
      },
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && Buffer.byteLength(value) <= max,
      },
    });
  };

/** Bỏ khoảng trắng, dấu chấm và gạch nối: "090 000.00-00" thành "0900000000". */
export const normalizePhone = (value: unknown) =>
  typeof value === 'string' ? value.replace(/[\s.()-]/g, '') : value;

export const IsVietnamesePhone = () =>
  Matches(/^(?:\+84|0)[1-9]\d{8,9}$/, {
    message: 'Số điện thoại không hợp lệ, ví dụ 0912345678',
  });
