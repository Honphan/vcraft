import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';

const databaseErrors: Record<string, [number, string]> = {
  P2002: [409, 'Dữ liệu đã tồn tại'],
  P2025: [404, 'Không tìm thấy dữ liệu'],
  P2003: [400, 'Tham chiếu tới dữ liệu không tồn tại'],
  P2020: [400, 'Giá trị vượt giới hạn cho phép'],
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const res = http.getResponse<Response>();
    const req = http.getRequest<Request>();
    const dbError =
      error instanceof Prisma.PrismaClientKnownRequestError
        ? error.code
        : undefined;
    const mapped = dbError && databaseErrors[dbError];
    if (mapped && !res.headersSent) {
      res.status(mapped[0]).json({ statusCode: mapped[0], message: mapped[1] });
      return;
    }
    const status = error instanceof HttpException ? error.getStatus() : 500;
    if (
      !res.headersSent &&
      error instanceof HttpException &&
      status >= 400 &&
      status < 500
    ) {
      const body = error.getResponse();
      const detail =
        typeof body === 'string'
          ? { message: body }
          : (body as { message?: unknown; code?: unknown });
      const message = detail.message;
      const valid =
        typeof message === 'string' ||
        (Array.isArray(message) && message.every((v) => typeof v === 'string'));
      const code =
        typeof detail.code === 'string' &&
        [
          'OUT_OF_STOCK',
          'ORDER_STATE_CONFLICT',
          'IDEMPOTENCY_CONFLICT',
          'PASSWORD_CHANGE_REQUIRED',
        ].includes(detail.code)
          ? detail.code
          : undefined;
      res.status(status).json({
        statusCode: status,
        code,
        message:
          valid &&
          !(error.cause instanceof SyntaxError) &&
          !(error.cause instanceof URIError)
            ? message
            : 'Yêu cầu không hợp lệ',
      });
      return;
    }
    const requestId = randomUUID();
    // Chỉ ghi vị trí lỗi, không ghi body, token, query hoặc thông báo lỗi từ driver.
    const frames =
      error instanceof Error
        ? error.stack
            ?.split('\n')
            .filter((line) => /^\s+at /.test(line))
            .slice(0, 10)
            .join('\n')
        : '';
    this.logger.error(
      {
        requestId,
        method: req.method,
        route: (req.route as { path?: string } | undefined)?.path,
        status,
        dbError,
        kind: error instanceof Error ? error.name : 'Unknown',
      },
      frames,
    );
    if (res.headersSent) {
      if (!res.writableEnded) res.end();
      return;
    }
    const statusCode = status >= 500 && status <= 599 ? status : 500;
    res.status(statusCode).json({
      statusCode,
      requestId,
      message: 'Không thể xử lý yêu cầu. Vui lòng thử lại sau.',
    });
  }
}
