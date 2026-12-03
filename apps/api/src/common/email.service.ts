import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  private get transporter() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT ?? 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    // shortcut: no SMTP configured → just log (dev/testing only)
    if (!host || !user || !pass) {
      this.logger.warn('SMTP not configured — email send skipped.');
      return null;
    }

    return nodemailer.createTransport({
      host,
      port,
      secure: Number(process.env.SMTP_PORT ?? 587) === 465,
      auth: { user, pass },
    });
  }

  async sendOtpEmail(email: string, code: string): Promise<boolean> {
    const transporter = this.transporter;
    if (!transporter) {
      // fallback: still return success (dev mode returns code directly anyway)
      return true;
    }

    try {
      await transporter.sendMail({
        from: `"Kawan Tumbuh" <${process.env.SMTP_FROM ?? 'no-reply@kawantumbuh.id'}>`,
        to: email,
        subject: 'Kode Verifikasi OTP — Kawan Tumbuh',
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
            <h2>Kode Verifikasi OTP</h2>
            <p>Hai,</p>
            <p>Kode verifikasi untuk akun Anda adalah:</p>
            <div style="font-size: 32px; font-weight: bold; text-align: center; margin: 24px 0;">
              ${code}
            </div>
            <p>Kode ini berlaku selama <strong>5 menit</strong>.</p>
            <p>Jika Anda tidak meminta kode ini, abaikan email ini.</p>
          </div>
        `,
      });
      return true;
    } catch (e) {
      this.logger.error(`Failed to send OTP email to ${email}: ${e instanceof Error ? e.message : String(e)}`);
      throw e;
    }
  }
}
