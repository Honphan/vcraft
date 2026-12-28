import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import QRCode from 'qrcode';

export function buildTraceUrl(frontendUrl: string, batchCode: string): string {
  const base = frontendUrl.replace(/\/+$/, '');
  return `${base}/trace/${encodeURIComponent(batchCode)}`;
}

export function buildTraceQrDataUrl(
  frontendUrl: string,
  batchCode: string,
): Promise<string> {
  return QRCode.toDataURL(buildTraceUrl(frontendUrl, batchCode), {
    width: 360,
    margin: 2,
    errorCorrectionLevel: 'M',
  });
}

/**
 * Sinh mã QR cho lô sản phẩm. QR chứa URL trang truy xuất trên frontend:
 *   {FRONTEND_URL}/trace/{batchCode}
 * Mọi sản phẩm cùng lô dùng chung một QR.
 */
@Injectable()
export class QrService {
  constructor(private readonly config: ConfigService) {}

  traceUrl(batchCode: string): string {
    return buildTraceUrl(
      this.config.get<string>('frontendUrl') ?? '',
      batchCode,
    );
  }

  toPng(batchCode: string): Promise<Buffer> {
    return QRCode.toBuffer(this.traceUrl(batchCode), {
      type: 'png',
      width: 512,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
  }

  toDataUrl(batchCode: string): Promise<string> {
    return buildTraceQrDataUrl(
      this.config.get<string>('frontendUrl') ?? '',
      batchCode,
    );
  }
}
