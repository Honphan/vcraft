import {
  BadRequestException,
  Injectable,
  type ArgumentMetadata,
  type PipeTransform,
} from '@nestjs/common';

/** PostgreSQL không lưu được ký tự NUL trong TEXT, nên chặn sớm bằng lỗi 400. */
@Injectable()
export class RejectNullBytesPipe implements PipeTransform {
  transform(value: unknown, { type }: ArgumentMetadata) {
    if (type === 'custom') return value;
    // Dùng hàng đợi thay cho đệ quy để JSON lồng sâu không làm tràn stack.
    const pending: unknown[] = [value];
    while (pending.length) {
      const item = pending.pop();
      if (typeof item === 'string') {
        if (item.includes('\0'))
          throw new BadRequestException('Dữ liệu chứa ký tự không hợp lệ');
      } else if (item && typeof item === 'object') {
        for (const child of Object.values(item)) pending.push(child);
      }
    }
    return value;
  }
}
