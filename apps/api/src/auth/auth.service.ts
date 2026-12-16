import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import {
  randomNumericCode,
  randomToken,
  sha256,
  verifyPassword,
} from '../common/crypto.util.js';
import { CreateUserDto } from '../users/dto/create-user.dto.js';
import { User } from '../users/entities/user.entity.js';
import { PublicUser, UsersService } from '../users/users.service.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { LogoutDto } from './dto/logout.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { SocialLoginDto } from './dto/social-login.dto.js';
import { VerifyResetCodeDto } from './dto/verify-reset-code.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { PasswordResetCode } from './entities/password-reset-code.entity.js';
import { OtpCode } from './entities/otp-code.entity.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { SocialAccount, SocialProvider } from './entities/social-account.entity.js';
import { JwtService } from './jwt.service.js';
import { EmailService } from '../common/email.service.js';

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 hari
const RESET_CODE_TTL_MS = 10 * 60 * 1000; // 10 menit
const RESET_CODE_MAX_ATTEMPTS = 5;

export interface SessionResult {
  user: PublicUser;
  tokenType: 'Bearer';
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface SocialAccountInfo {
  id: string;
  provider: string;
  providerUserId: string;
  createdAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
    @InjectRepository(SocialAccount)
    private readonly socialAccountsRepository: Repository<SocialAccount>,
    @InjectRepository(PasswordResetCode)
    private readonly resetCodesRepository: Repository<PasswordResetCode>,
    @InjectRepository(OtpCode)
    private readonly otpCodesRepository: Repository<OtpCode>,
    private readonly emailService: EmailService,
  ) {}

  async register(dto: CreateUserDto): Promise<SessionResult> {
    const user = await this.usersService.create(dto);
    return this.issueSession(user);
  }

  async login(dto: LoginDto, userAgent?: string): Promise<SessionResult> {
    const user = await this.usersService.findByEmail(dto.email);

    if (!user || !verifyPassword(dto.password, user.password)) {
      throw new UnauthorizedException('Email atau password salah');
    }

    return this.issueSession(user, userAgent);
  }

  async refresh(dto: RefreshTokenDto, userAgent?: string): Promise<SessionResult> {
    const tokenHash = sha256(dto.refreshToken);
    const stored = await this.refreshTokensRepository.findOne({
      where: { tokenHash },
    });

    if (!stored) {
      throw new UnauthorizedException('Refresh token tidak valid');
    }

    if (stored.revokedAt) {
      // Token lama dipakai ulang -> indikasi token bocor, cabut semua sesi user.
      await this.revokeAll(stored.userId);
      throw new UnauthorizedException('Refresh token sudah digunakan, silakan login ulang');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      stored.revokedAt = new Date();
      await this.refreshTokensRepository.save(stored);
      throw new UnauthorizedException('Refresh token sudah kedaluwarsa, silakan login ulang');
    }

    stored.revokedAt = new Date();
    await this.refreshTokensRepository.save(stored);

    const user = await this.usersService.findById(stored.userId);
    return this.issueSession(user, userAgent);
  }

  async logout(dto: LogoutDto): Promise<{ success: boolean; message: string }> {
    await this.refreshTokensRepository.update(
      { tokenHash: sha256(dto.refreshToken), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    return { success: true, message: 'Berhasil logout' };
  }

  async logoutAll(userId: string): Promise<{ success: boolean; revokedSessions: number }> {
    const result = await this.refreshTokensRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    return { success: true, revokedSessions: result.affected ?? 0 };
  }

  async listSessions(userId: string): Promise<SessionInfo[]> {
    const sessions = await this.refreshTokensRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });

    return sessions.map((session) => ({
      id: session.id,
      userAgent: session.userAgent,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      revokedAt: session.revokedAt,
    }));
  }

  async revokeSession(userId: string, sessionId: string): Promise<{ success: boolean }> {
    const session = await this.refreshTokensRepository.findOne({
      where: { id: sessionId, userId },
    });

    if (!session) {
      throw new NotFoundException('Sesi tidak ditemukan');
    }

    if (!session.revokedAt) {
      session.revokedAt = new Date();
      await this.refreshTokensRepository.save(session);
    }

    return { success: true };
  }

  async socialLogin(dto: SocialLoginDto, userAgent?: string): Promise<SessionResult> {
    const { provider, idToken, code } = dto;

    let token: string;
    if (provider === SocialProvider.FACEBOOK && code) {
      token = await this.exchangeFacebookCode(code);
    } else {
      if (!idToken) {
        throw new BadRequestException('idToken atau code wajib dikirim');
      }
      token = idToken;
    }

    // Verifikasi token ke provider sebelum membuat sesi (jangan percaya body client).
    const verified = await this.verifySocialToken(provider, token);
    const providerUserId = verified.providerUserId;
    const emailFromVerify = verified.email?.trim().toLowerCase() ?? null;
    const nameFromVerify = verified.name?.trim() ?? null;

    let account = await this.socialAccountsRepository.findOne({
      where: {
        provider: dto.provider,
        providerUserId,
      },
    });

    if (account) {
      const user = await this.usersService.findById(account.userId);
      return this.issueSession(user, userAgent);
    }

    const email = (dto.email?.trim().toLowerCase() ?? emailFromVerify ?? null);

    if (!email) {
      throw new BadRequestException(
        'Email wajib dikirim saat akun sosial belum pernah ditautkan',
      );
    }

    let user = await this.usersService.findByEmail(email);

    if (!user) {
      user = await this.usersService.create({
        username: dto.username?.trim() || nameFromVerify || this.buildUsername(email),
        email,
        password: randomToken(24),
        termsAccepted: true,
      });
    }

    try {
      account = await this.socialAccountsRepository.save(
        this.socialAccountsRepository.create({
          userId: user.id,
          provider: dto.provider,
          providerUserId,
        }),
      );
    } catch {
      // Bisa terjadi race condition saat dua request menautkan akun yang sama.
      const existing = await this.socialAccountsRepository.findOne({
        where: { provider: dto.provider, providerUserId },
      });
      if (!existing) {
        throw new BadRequestException('Gagal menautkan akun sosial');
      }
      account = existing;
    }

    return this.issueSession(user, userAgent);
  }

  /**
   * Verifikasi token provider, kembalikan identitas yang terpercaya.
   * - google: idToken → GET oauth2.googleapis.com/tokeninfo, aud == GOOGLE_CLIENT_ID
   * - facebook: access token → debug_token + /me, app_id == FACEBOOK_APP_ID
   */
  private async verifySocialToken(
    provider: SocialProvider,
    token: string,
  ): Promise<{ providerUserId: string; email?: string; name?: string }> {
    try {
      if (provider === SocialProvider.GOOGLE) {
        const clientId = process.env.GOOGLE_CLIENT_ID;
        if (!clientId) throw new UnauthorizedException('GOOGLE_CLIENT_ID belum dikonfigurasi');
        const res = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`,
        );
        if (!res.ok) throw new UnauthorizedException('Token sosial tidak valid');
        const info = (await res.json()) as { aud?: string; sub?: string; email?: string; name?: string };
        if (info.aud !== clientId) throw new UnauthorizedException('Token sosial tidak valid');
        if (!info.sub) throw new UnauthorizedException('Token sosial tidak valid');
        return { providerUserId: info.sub, email: info.email, name: info.name };
      }

      if (provider === SocialProvider.FACEBOOK) {
        const appId = process.env.FACEBOOK_APP_ID;
        const appSecret = process.env.FACEBOOK_APP_SECRET;
        if (!appId || !appSecret) throw new UnauthorizedException('Facebook belum dikonfigurasi');
        const debugRes = await fetch(
          `https://graph.facebook.com/debug_token?input_token=${encodeURIComponent(token)}&access_token=${appId}|${appSecret}`,
        );
        if (!debugRes.ok) throw new UnauthorizedException('Token sosial tidak valid');
        const debug = (await debugRes.json()) as { data?: { is_valid?: boolean; app_id?: string } };
        if (debug.data?.is_valid !== true || debug.data?.app_id !== appId) {
          throw new UnauthorizedException('Token sosial tidak valid');
        }
        const meRes = await fetch(
          `https://graph.facebook.com/me?fields=id,email&access_token=${encodeURIComponent(token)}`,
        );
        if (!meRes.ok) throw new UnauthorizedException('Token sosial tidak valid');
        const me = (await meRes.json()) as { id?: string; email?: string };
        if (!me.id) throw new UnauthorizedException('Token sosial tidak valid');
        return { providerUserId: me.id, email: me.email };
      }

      throw new UnauthorizedException('Provider sosial tidak dikenal');
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Token sosial tidak valid');
    }
  }

  /**
   * Tukar Facebook authorization code ke access token via Graph API.
     * Parameter `code` dikirim dari frontend (`response_type=code` WebView flow).
     */
    private async exchangeFacebookCode(code: string): Promise<string> {
      const appId = process.env.FACEBOOK_APP_ID;
      const appSecret = process.env.FACEBOOK_APP_SECRET;
      if (!appId || !appSecret) throw new UnauthorizedException('Facebook belum dikonfigurasi');
      // Gunakan redirect_uri yang sama dengan frontend diubah WebView
      const redirectUri = process.env.FACEBOOK_REDIRECT_URI ?? 'http://localhost:8080/auth/facebook/callback';
      const url = `https://graph.facebook.com/v23.0/oauth/access_token?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${encodeURIComponent(appSecret)}&code=${encodeURIComponent(code)}`;
      try {
        const res = await fetch(url);
        if (!res.ok) {
          const txt = await res.text();
          throw new UnauthorizedException('Kode login Facebook tidak valid: ' + txt);
        }
        const data = (await res.json()) as { access_token?: string };
        if (!data.access_token) {
          throw new UnauthorizedException('Kode login Facebook tidak valid: response tidak mengandung access_token');
        }
        return data.access_token;
      } catch (err) {
        if (err instanceof UnauthorizedException) throw err;
        throw new UnauthorizedException('Token sosial tidak valid');
      }
    }

  async listSocialAccounts(userId: string): Promise<SocialAccountInfo[]> {
    const accounts = await this.socialAccountsRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });

    return accounts.map((account) => ({
      id: account.id,
      provider: account.provider,
      providerUserId: account.providerUserId,
      createdAt: account.createdAt,
    }));
  }

  async unlinkSocialAccount(userId: string, accountId: string): Promise<void> {
    const result = await this.socialAccountsRepository.delete({
      id: accountId,
      userId,
    });

    if (!result.affected) {
      throw new NotFoundException('Akun sosial tidak ditemukan');
    }
  }

  async forgotPassword(
    dto: ForgotPasswordDto,
  ): Promise<{ success: boolean; message: string; resetCode?: string }> {
    const email = dto.email.trim().toLowerCase();
    const message =
      'Jika email terdaftar, kode reset password sudah dibuat dan dikirim.';

    const user = await this.usersService.findByEmail(email);
    if (!user) {
      // Tetap balas sukses agar penyerang tidak bisa menebak email terdaftar.
      return { success: true, message };
    }

    // Kode lama yang belum terpakai dianggap hangus.
    await this.resetCodesRepository.update(
      { email, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    const code = randomNumericCode(6);
    await this.resetCodesRepository.save(
      this.resetCodesRepository.create({
        email,
        codeHash: sha256(code),
        expiresAt: new Date(Date.now() + RESET_CODE_TTL_MS),
        usedAt: null,
        attempts: 0,
      }),
    );

    const response: { success: boolean; message: string; resetCode?: string } = {
      success: true,
      message,
    };

    // Kirim email reset password
    await this.emailService.sendResetPasswordEmail(email, code);

    // Hanya untuk kebutuhan development/testing. Jangan dikembalikan di production.
    if (process.env.NODE_ENV !== 'production') {
      response.resetCode = code;
    }

    return response;
  }

  async verifyResetCode(
    dto: VerifyResetCodeDto,
  ): Promise<{ valid: boolean; expiresAt: Date }> {
    const record = await this.consumeResetCode(dto.email, dto.code);
    return { valid: true, expiresAt: record.expiresAt };
  }

  /** *--- OTP EMAIL --- */

  async sendOtp(dto: { email: string }): Promise<{ success: boolean; message: string; otp?: string }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      // Tetap sukses agar attacker tidak bisa menebak email terdaftar
      return { success: true, message: 'Jika email terdaftar, kode OTP sudah dikirim.' };
    }
    // Hapus kode OTP lama belum digunakan
    // (kosongkan karena kita pakai repository baru; jika mau reuse PasswordResetCode,
    // bisa update filter di sini)

    const code = randomNumericCode(6);
    await this.otpCodesRepository.save(
      this.otpCodesRepository.create({
        email,
        codeHash: sha256(code),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 menit
        usedAt: null,
        attempts: 0,
      }),
    );

    await this.emailService.sendOtpEmail(email, code);

    const response: { success: boolean; message: string; otp?: string } = {
      success: true,
      message: 'Kode OTP sudah dikirim ke email Anda.',
    };

    return response;
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ success: boolean; message: string; session?: any }> {
    const email = dto.email.trim().toLowerCase();
    const code = dto.code;

    const record = await this.otpCodesRepository.findOne({
      where: { email, usedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });

    if (!record) {
      return { success: false, message: 'Kode OTP tidak valid atau sudah kadaluarsa.' };
    }

    // Cek attempt
    record.attempts += 1;
    if (record.attempts >= 3) {
      record.usedAt = new Date();
      await this.otpCodesRepository.save(record);
      return { success: false, message: 'Terlalu banyak percobaan. Kode OTP batal.' };
    }

    // Cek expired
    if (record.expiresAt.getTime() <= Date.now()) {
      record.usedAt = new Date();
      await this.otpCodesRepository.save(record);
      return { success: false, message: 'Kode OTP sudah kadaluarsa.' };
    }

    // Cek kode
    const codeHash = sha256(code);
    if (record.codeHash !== codeHash) {
      await this.otpCodesRepository.save(record);
      return { success: false, message: 'Kode OTP salah.' };
    }

    // Kode valid → buat session user
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      return { success: false, message: 'User tidak ditemukan.' };
    }

    const session = await this.issueSession(user);
    // Hapus kode setelah digunakan
    record.usedAt = new Date();
    await this.otpCodesRepository.save(record);

    return { success: true, message: 'Login berhasil', session };
  }

  async resetPassword(
    dto: ResetPasswordDto,
  ): Promise<{ success: boolean; message: string }> {
    const record = await this.consumeResetCode(dto.email, dto.code);

    record.usedAt = new Date();
    await this.resetCodesRepository.save(record);

    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new NotFoundException('User tidak ditemukan');
    }

    await this.usersService.updatePassword(dto.email, dto.newPassword);
    await this.revokeAll(user.id);

    return {
      success: true,
      message: 'Password berhasil direset. Silakan login dengan password baru.',
    };
  }

  private async issueSession(user: User, userAgent?: string): Promise<SessionResult> {
    const accessToken = this.jwtService.issue({
      sub: user.id,
      username: user.username,
      email: user.email,
    });

    const refreshToken = randomToken(48);
    await this.refreshTokensRepository.save(
      this.refreshTokensRepository.create({
        userId: user.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        revokedAt: null,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
      }),
    );

    return {
      user: UsersService.toPublic(user),
      tokenType: 'Bearer',
      accessToken,
      refreshToken,
      expiresIn: this.jwtService.ttlSeconds,
    };
  }

  private async revokeAll(userId: string): Promise<void> {
    await this.refreshTokensRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private async consumeResetCode(
    rawEmail: string,
    code: string,
  ): Promise<PasswordResetCode> {
    const email = rawEmail.trim().toLowerCase();
    const record = await this.resetCodesRepository.findOne({
      where: { email, usedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });

    if (!record) {
      throw new BadRequestException('Kode reset tidak valid atau sudah kedaluwarsa');
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      record.usedAt = new Date();
      await this.resetCodesRepository.save(record);
      throw new BadRequestException('Kode reset sudah kedaluwarsa');
    }

    if (record.attempts >= RESET_CODE_MAX_ATTEMPTS) {
      record.usedAt = new Date();
      await this.resetCodesRepository.save(record);
      throw new BadRequestException(
        'Terlalu banyak percobaan. Silakan minta kode reset baru.',
      );
    }

    if (record.codeHash !== sha256(code)) {
      record.attempts += 1;
      if (record.attempts >= RESET_CODE_MAX_ATTEMPTS) {
        record.usedAt = new Date();
      }
      await this.resetCodesRepository.save(record);
      throw new BadRequestException('Kode reset tidak valid');
    }

    return record;
  }

  private buildUsername(email: string): string {
    const base =
      email
        .split('@')[0]
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .slice(0, 35) || 'user';
    const suffix = randomToken(6).replace(/[^a-z0-9]/gi, '').slice(0, 6);

    return `${base}_${suffix || 'user'}`.slice(0, 50);
  }
}
