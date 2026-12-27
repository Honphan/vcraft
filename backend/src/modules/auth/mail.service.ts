import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { AppConfig } from '../../config/configuration.js';

export interface PasswordResetMailPayload {
  to: string;
  fullName: string;
  resetUrl: string;
  ttlMinutes: number;
}

export interface MailSendResult {
  delivered: 'smtp' | 'dev-preview' | 'log';
  previewUrl?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Gửi email khôi phục mật khẩu qua SMTP khi đã cấu hình `SMTP_HOST`.
 * Khi chạy cục bộ/demo chưa đặt SMTP, ghi liên kết vào log và trả `previewUrl`
 * (chỉ khi không phải tên miền triển khai công khai).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly mailConfig: AppConfig['mail'];

  constructor(config: ConfigService) {
    this.mailConfig = config.getOrThrow<AppConfig['mail']>('mail');
    if (this.mailConfig.host) {
      this.transporter = nodemailer.createTransport({
        host: this.mailConfig.host,
        port: this.mailConfig.port,
        secure: this.mailConfig.secure,
        ...(this.mailConfig.user
          ? {
              auth: {
                user: this.mailConfig.user,
                pass: this.mailConfig.pass,
              },
            }
          : {}),
      });
      this.logger.log(
        `Đã bật gửi email qua SMTP (${this.mailConfig.host}:${this.mailConfig.port})`,
      );
    } else {
      this.transporter = null;
    }
  }

  async sendPasswordReset(
    payload: PasswordResetMailPayload,
  ): Promise<MailSendResult> {
    const { to, fullName, resetUrl, ttlMinutes } = payload;

    if (!this.transporter) {
      this.logger.log(
        `[Password Reset] Chưa cấu hình SMTP. Liên kết đặt lại mật khẩu cho ${to} (hiệu lực ${ttlMinutes} phút): ${resetUrl}`,
      );
      if (this.mailConfig.allowDevPreview) {
        return { delivered: 'dev-preview', previewUrl: resetUrl };
      }
      return { delivered: 'log' };
    }

    const safeName = escapeHtml(fullName);
    const safeUrl = escapeHtml(resetUrl);

    await this.transporter.sendMail({
      from: this.mailConfig.from,
      to,
      subject: 'vCraft Đông Hồ — Đặt lại mật khẩu tài khoản',
      text: [
        `Xin chào ${fullName},`,
        '',
        'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản vCraft của bạn.',
        `Vui lòng mở liên kết sau trong vòng ${ttlMinutes} phút để đặt mật khẩu mới:`,
        resetUrl,
        '',
        'Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.',
      ].join('\n'),
      html: `
        <div style="font-family: 'Be Vietnam Pro', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #FAF6EE; border: 1px solid #DECDB3; border-radius: 12px; padding: 28px; color: #1B1716;">
          <p style="margin: 0; font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #8A251A;">
            Làng tranh dân gian Đông Hồ · vCraft
          </p>
          <h1 style="margin: 12px 0 16px; font-family: Georgia, serif; font-size: 22px; color: #3B1E11;">
            Đặt lại mật khẩu tài khoản
          </h1>
          <p style="margin: 0 0 12px; line-height: 1.6;">Xin chào <strong>${safeName}</strong>,</p>
          <p style="margin: 0 0 20px; line-height: 1.6;">
            Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.
            Liên kết dưới đây có hiệu lực trong <strong>${ttlMinutes} phút</strong> và chỉ sử dụng được một lần:
          </p>
          <p style="margin: 24px 0;">
            <a href="${safeUrl}" style="display: inline-block; background: #8A251A; color: #FAF6EE; text-decoration: none; font-weight: 600; padding: 12px 22px; border-radius: 4px;">
              Đặt lại mật khẩu
            </a>
          </p>
          <p style="margin: 0 0 8px; font-size: 13px; color: #6E615E;">
            Nếu nút không hoạt động, hãy sao chép đường dẫn sau vào trình duyệt:
          </p>
          <p style="margin: 0 0 20px; font-size: 12px; word-break: break-all; color: #8A251A;">
            ${safeUrl}
          </p>
          <hr style="border: 0; border-top: 1px solid #E4D7C5; margin: 20px 0;" />
          <p style="margin: 0; font-size: 12px; color: #6E615E;">
            Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này — mật khẩu hiện tại của bạn vẫn giữ nguyên.
          </p>
        </div>
      `,
    });

    return { delivered: 'smtp' };
  }
}
