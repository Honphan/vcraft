import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';

/** Đổi lỗi Prisma thường gặp thành HTTP status dễ hiểu. */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    const map: Record<string, { status: number; message: string }> = {
      P2002: { status: HttpStatus.CONFLICT, message: 'Dữ liệu đã tồn tại' },
      P2025: { status: HttpStatus.NOT_FOUND, message: 'Không tìm thấy dữ liệu' },
      P2003: {
        status: HttpStatus.BAD_REQUEST,
        message: 'Tham chiếu tới dữ liệu không tồn tại',
      },
    };
    const mapped = map[exception.code] ?? {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Lỗi cơ sở dữ liệu',
    };

    res.status(mapped.status).json({
      statusCode: mapped.status,
      message: mapped.message,
      code: exception.code,
      meta: exception.meta,
    });
  }
}
