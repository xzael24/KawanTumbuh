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
      if (process.env.NODE_ENV === 'production') {
        throw new Error('SMTP belum dikonfigurasi');
      }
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
      this.logger.warn(`[DEV] SMTP belum diatur. Kode OTP: ${code}`);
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
      this.logger.error(`Gagal mengirim email OTP: ${e instanceof Error ? e.message : String(e)}`);
      throw e;
    }
  }

  async sendResetPasswordEmail(email: string, code: string): Promise<boolean> {
    const transporter = this.transporter;
    if (!transporter) {
      this.logger.warn(`[DEV] SMTP belum diatur. Kode reset password: ${code}`);
      return true;
    }

    try {
      await transporter.sendMail({
        from: `"Kawan Tumbuh" <${process.env.SMTP_FROM ?? 'no-reply@kawantumbuh.id'}>`,
        to: email,
        subject: 'Kode Reset Password — Kawan Tumbuh',
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
            <h2>Reset Password</h2>
            <p>Hai,</p>
            <p>Kami menerima permintaan reset password untuk akun Anda.</p>
            <p>Gunakan kode berikut untuk membuat password baru:</p>
            <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px;
                        text-align: center; margin: 24px 0; color: #5F8F8A;">
              ${code}
            </div>
            <p>Kode ini berlaku selama <strong>10 menit</strong>.</p>
            <p>Jika Anda tidak meminta reset password, abaikan email ini — 
               password Anda tidak akan berubah.</p>
          </div>
        `,
      });
      return true;
    } catch (e) {
      this.logger.error(`Gagal mengirim email reset: ${e instanceof Error ? e.message : String(e)}`);
      throw e;
    }
  }
}
