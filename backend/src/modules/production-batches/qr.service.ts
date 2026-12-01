import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import QRCode from 'qrcode';

/**
 * Sinh mã QR cho lô sản phẩm. QR chứa URL trang truy xuất trên frontend:
 *   {FRONTEND_URL}/trace/{batchCode}
 * Mọi sản phẩm cùng lô dùng chung một QR.
 */
@Injectable()
export class QrService {
  constructor(private readonly config: ConfigService) {}

  traceUrl(batchCode: string): string {
    const base = this.config.get<string>('frontendUrl') ?? '';
    return `${base}/trace/${encodeURIComponent(batchCode)}`;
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
    return QRCode.toDataURL(this.traceUrl(batchCode), { width: 512, margin: 2 });
  }
}
