import { BadRequestException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { IsNull, Not, Repository } from 'typeorm';
import { AppError } from '../common/app-error.js';
import {
  hashPassword,
  randomNumericCode,
  randomToken,
  sha256,
  verifyPassword,
} from '../common/crypto.util.js';
import { EmailService } from '../common/email.service.js';
import { CreateUserDto } from '../users/dto/create-user.dto.js';
import { User } from '../users/entities/user.entity.js';
import { PublicUser, UsersService } from '../users/users.service.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { LogoutDto } from './dto/logout.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { SocialLoginDto } from './dto/social-login.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { VerifyResetCodeDto } from './dto/verify-reset-code.dto.js';
import { OtpCode } from './entities/otp-code.entity.js';
import { PasswordResetCode } from './entities/password-reset-code.entity.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { SocialAccount, SocialProvider } from './entities/social-account.entity.js';
import { verifyGoogleIdToken } from './google.js';
import { JwtService } from './jwt.service.js';

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 hari
/** Token yang baru dirotasi masih diterima, supaya dua refresh bersamaan tidak mengeluarkan pengguna. */
const ROTATION_GRACE_MS = 30 * 1000;
const RESET_CODE_TTL_MS = 10 * 60 * 1000;
const RESET_CODE_MAX_ATTEMPTS = 5;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 3;

const OTP_SENT_MESSAGE = 'Jika email terdaftar, kode OTP sudah dikirim.';
const RESET_SENT_MESSAGE = 'Jika email terdaftar, kode reset password sudah dibuat dan dikirim.';

const refreshInvalid = () =>
  new AppError(401, 'REFRESH_INVALID', 'Sesi sudah berakhir, silakan masuk ulang');
const otpInvalid = () => new AppError(400, 'OTP_INVALID', 'Kode OTP salah.');
const otpLocked = () =>
  new AppError(429, 'OTP_LOCKED', 'Terlalu banyak percobaan. Kode OTP batal.');
const resetInvalid = () => new AppError(400, 'RESET_CODE_INVALID', 'Kode reset tidak valid');
const resetLocked = () =>
  new AppError(429, 'RESET_CODE_LOCKED', 'Terlalu banyak percobaan. Silakan minta kode reset baru.');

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

interface SocialIdentity {
  providerUserId: string;
  email?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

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
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi yang Anda masukkan salah');
    }

    return this.issueSession(user, userAgent);
  }

  async refresh(dto: RefreshTokenDto, userAgent?: string): Promise<SessionResult> {
    const tokenHash = sha256(dto.refreshToken);
    let stored = await this.refreshTokensRepository.findOne({ where: { tokenHash } });
    if (!stored) throw refreshInvalid();

    if (!stored.revokedAt) {
      if (stored.expiresAt.getTime() <= Date.now()) {
        await this.refreshTokensRepository.update({ id: stored.id }, { revokedAt: new Date() });
        throw refreshInvalid();
      }
      const rotated = await this.refreshTokensRepository.update(
        { id: stored.id, revokedAt: IsNull() },
        { revokedAt: new Date(), rotatedAt: new Date() },
      );
      if (rotated.affected) {
        return this.issueSession(await this.usersService.findById(stored.userId), userAgent);
      }
      // Request lain mendahului; nilai ulang keadaan terbarunya.
      stored = await this.refreshTokensRepository.findOne({ where: { tokenHash } });
      if (!stored) throw refreshInvalid();
    }

    if (stored.rotatedAt && Date.now() - stored.rotatedAt.getTime() < ROTATION_GRACE_MS) {
      return this.issueSession(await this.usersService.findById(stored.userId), userAgent);
    }

    // Token lama dipakai ulang -> indikasi token bocor, cabut semua sesi user.
    await this.revokeAll(stored.userId);
    throw refreshInvalid();
  }

  async logout(dto: LogoutDto): Promise<{ success: boolean; message: string }> {
    const tokenHash = sha256(dto.refreshToken);
    await this.refreshTokensRepository.update(
      { tokenHash, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    // Token yang baru dirotasi juga kehilangan kelonggarannya.
    await this.refreshTokensRepository.update({ tokenHash }, { rotatedAt: null });

    return { success: true, message: 'Berhasil logout' };
  }

  async logoutAll(userId: string): Promise<{ success: boolean; revokedSessions: number }> {
    return { success: true, revokedSessions: await this.revokeAll(userId) };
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

    await this.refreshTokensRepository.update(
      { id: sessionId },
      { revokedAt: session.revokedAt ?? new Date(), rotatedAt: null },
    );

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

    // Identitas hanya berasal dari provider, tidak pernah dari body client.
    const verified = await this.verifySocialToken(provider, token);
    const { providerUserId } = verified;

    const account = await this.socialAccountsRepository.findOne({
      where: { provider, providerUserId },
    });
    if (account) {
      return this.issueSession(await this.usersService.findById(account.userId), userAgent);
    }

    const email = verified.email?.trim().toLowerCase();
    if (!email) {
      throw new BadRequestException(
        'Akun sosial ini tidak membagikan email. Izinkan akses email atau daftar dengan email.',
      );
    }

    const fromGoogle = provider === SocialProvider.GOOGLE;
    let user = await this.usersService.findByEmail(email);

    if (!user) {
      user = await this.usersService.create({
        username: await this.availableUsername(email),
        email,
        password: randomToken(24),
        termsAccepted: true,
      });
      if (fromGoogle) await this.usersService.save(user, { emailVerifiedAt: new Date() });
    } else if (fromGoogle && !user.emailVerifiedAt) {
      // Akun belum terverifikasi bisa saja dibuat orang lain dengan email ini.
      await this.usersService.save(user, {
        password: hashPassword(randomToken(24)),
        emailVerifiedAt: new Date(),
      });
      await this.revokeAll(user.id);
    }

    try {
      await this.socialAccountsRepository.save(
        this.socialAccountsRepository.create({ userId: user.id, provider, providerUserId }),
      );
    } catch {
      // Dua request menautkan akun yang sama secara bersamaan.
      const existing = await this.socialAccountsRepository.findOne({
        where: { provider, providerUserId },
      });
      if (!existing) throw new BadRequestException('Gagal menautkan akun sosial');
    }

    return this.issueSession(user, userAgent);
  }

  private async verifySocialToken(provider: SocialProvider, token: string): Promise<SocialIdentity> {
    const invalid = () => new UnauthorizedException('Token sosial tidak valid');

    if (provider === SocialProvider.GOOGLE) {
      const identity = await verifyGoogleIdToken(token);
      if (!identity) throw invalid();
      if (identity.email && !identity.emailVerified) throw invalid();
      return { providerUserId: identity.sub, email: identity.email };
    }

    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;
    if (!appId || !appSecret) throw new UnauthorizedException('Facebook belum dikonfigurasi');
    try {
      const debugRes = await fetch(
        `https://graph.facebook.com/debug_token?input_token=${encodeURIComponent(token)}&access_token=${appId}|${appSecret}`,
      );
      if (!debugRes.ok) throw invalid();
      const debug = (await debugRes.json()) as { data?: { is_valid?: boolean; app_id?: string } };
      if (debug.data?.is_valid !== true || debug.data?.app_id !== appId) throw invalid();

      const meRes = await fetch(
        `https://graph.facebook.com/me?fields=id,email&access_token=${encodeURIComponent(token)}`,
      );
      if (!meRes.ok) throw invalid();
      const me = (await meRes.json()) as { id?: string; email?: string };
      if (!me.id) throw invalid();
      return { providerUserId: me.id, email: me.email };
    } catch {
      throw invalid();
    }
  }

  /** Tukar Facebook authorization code (WebView flow) ke access token via Graph API. */
  private async exchangeFacebookCode(code: string): Promise<string> {
    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;
    if (!appId || !appSecret) throw new UnauthorizedException('Facebook belum dikonfigurasi');
    // Harus sama dengan redirect_uri yang dipakai WebView.
    const redirectUri =
      process.env.FACEBOOK_REDIRECT_URI ?? 'http://localhost:8080/auth/facebook/callback';
    const url = `https://graph.facebook.com/v23.0/oauth/access_token?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${encodeURIComponent(appSecret)}&code=${encodeURIComponent(code)}`;
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as { access_token?: string };
        if (data.access_token) return data.access_token;
      }
    } catch {
      // Balasan mentah Facebook sengaja tidak diteruskan ke client.
    }
    throw new UnauthorizedException('Kode login Facebook tidak valid');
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
    const result = await this.socialAccountsRepository.delete({ id: accountId, userId });
    if (!result.affected) {
      throw new NotFoundException('Akun sosial tidak ditemukan');
    }
  }

  /** Balasannya selalu sama, terdaftar atau tidak, dan tidak pernah memuat kode. */
  async forgotPassword(dto: ForgotPasswordDto): Promise<{ success: boolean; message: string }> {
    const email = dto.email.trim().toLowerCase();
    const response = { success: true, message: RESET_SENT_MESSAGE };
    if (!(await this.usersService.findByEmail(email))) return response;

    // Kode lama yang belum terpakai dianggap hangus.
    await this.resetCodesRepository.update({ email, usedAt: IsNull() }, { usedAt: new Date() });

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
    await this.deliver(() => this.emailService.sendResetPasswordEmail(email, code));

    return response;
  }

  async verifyResetCode(dto: VerifyResetCodeDto): Promise<{ valid: boolean; expiresAt: Date }> {
    const record = await this.checkResetCode(dto.email, dto.code);
    return { valid: true, expiresAt: record.expiresAt };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ success: boolean; message: string }> {
    const record = await this.checkResetCode(dto.email, dto.code);

    const claimed = await this.resetCodesRepository.update(
      { id: record.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );
    if (!claimed.affected) throw resetInvalid();

    const user = await this.usersService.findByEmail(dto.email);
    if (!user) throw resetInvalid();

    await this.usersService.save(user, {
      password: hashPassword(dto.newPassword),
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
    });
    await this.revokeAll(user.id);

    return { success: true, message: 'Password berhasil direset. Silakan login dengan password baru.' };
  }

  async sendOtp(dto: { email: string }): Promise<{ success: boolean; message: string }> {
    const email = dto.email.trim().toLowerCase();
    const response = { success: true, message: OTP_SENT_MESSAGE };
    if (!(await this.usersService.findByEmail(email))) return response;

    // Kode baru menghanguskan kode lama.
    await this.otpCodesRepository.update({ email, usedAt: IsNull() }, { usedAt: new Date() });

    const code = randomNumericCode(6);
    await this.otpCodesRepository.save(
      this.otpCodesRepository.create({
        email,
        codeHash: sha256(code),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
        usedAt: null,
        attempts: 0,
      }),
    );
    await this.deliver(() => this.emailService.sendOtpEmail(email, code));

    return response;
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ success: boolean; message: string; session: SessionResult }> {
    const email = dto.email.trim().toLowerCase();
    const record = await this.otpCodesRepository.findOne({
      where: { email },
      order: { createdAt: 'DESC' },
    });

    if (!record) throw otpInvalid();
    if (record.attempts >= OTP_MAX_ATTEMPTS) throw otpLocked();
    if (record.usedAt) throw otpInvalid();
    if (record.expiresAt.getTime() <= Date.now()) {
      throw new AppError(400, 'OTP_EXPIRED', 'Kode OTP sudah kadaluarsa.');
    }

    const correct = record.codeHash === sha256(dto.code);
    const attempts = correct ? record.attempts : record.attempts + 1;
    // Syarat attempts lama membuat percobaan bersamaan tidak bisa melewati batas.
    const claimed = await this.otpCodesRepository.update(
      { id: record.id, usedAt: IsNull(), attempts: record.attempts },
      { attempts, usedAt: correct || attempts >= OTP_MAX_ATTEMPTS ? new Date() : null },
    );
    if (!claimed.affected) throw otpInvalid();
    if (!correct) throw attempts >= OTP_MAX_ATTEMPTS ? otpLocked() : otpInvalid();

    const user = await this.usersService.findByEmail(email);
    if (!user) throw otpInvalid();
    if (!user.emailVerifiedAt) {
      await this.usersService.save(user, { emailVerifiedAt: new Date() });
    }

    return { success: true, message: 'Login berhasil', session: await this.issueSession(user) };
  }

  /** Kegagalan kirim email tidak boleh membedakan balasan email terdaftar dan tidak. */
  private async deliver(send: () => Promise<unknown>): Promise<void> {
    try {
      await send();
    } catch (error) {
      this.logger.error(`Email tidak terkirim: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async availableUsername(email: string): Promise<string> {
    const base = email.split('@')[0].replace(/[^a-z0-9._]/g, '_').slice(0, 44) || 'user';
    let candidate = base;
    for (let n = 2; await this.usersService.existsByUsername(candidate); n++) {
      candidate = n > 50 ? `${base}${randomNumericCode(6)}` : `${base}${n}`;
    }
    return candidate;
  }

  private async issueSession(user: User, userAgent?: string): Promise<SessionResult> {
    const sid = randomUUID();
    const refreshToken = randomToken(48);
    await this.refreshTokensRepository.save(
      this.refreshTokensRepository.create({
        id: sid,
        userId: user.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        revokedAt: null,
        rotatedAt: null,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
      }),
    );

    return {
      user: UsersService.toPublic(user),
      tokenType: 'Bearer',
      accessToken: this.jwtService.issue({
        sub: user.id,
        username: user.username,
        email: user.email,
        sid,
      }),
      refreshToken,
      expiresIn: this.jwtService.ttlSeconds,
    };
  }

  /** Mencabut semua sesi, termasuk kelonggaran token yang baru dirotasi. */
  private async revokeAll(userId: string): Promise<number> {
    const result = await this.refreshTokensRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    await this.refreshTokensRepository.update(
      { userId, rotatedAt: Not(IsNull()) },
      { rotatedAt: null },
    );
    return result.affected ?? 0;
  }

  private async checkResetCode(rawEmail: string, code: string): Promise<PasswordResetCode> {
    const email = rawEmail.trim().toLowerCase();
    const record = await this.resetCodesRepository.findOne({
      where: { email },
      order: { createdAt: 'DESC' },
    });

    if (!record) throw resetInvalid();
    if (record.attempts >= RESET_CODE_MAX_ATTEMPTS) throw resetLocked();
    if (record.usedAt) throw resetInvalid();
    if (record.expiresAt.getTime() <= Date.now()) {
      throw new AppError(400, 'RESET_CODE_EXPIRED', 'Kode reset sudah kedaluwarsa');
    }

    if (record.codeHash !== sha256(code)) {
      const attempts = record.attempts + 1;
      await this.resetCodesRepository.update(
        { id: record.id, attempts: record.attempts },
        { attempts, usedAt: attempts >= RESET_CODE_MAX_ATTEMPTS ? new Date() : null },
      );
      throw attempts >= RESET_CODE_MAX_ATTEMPTS ? resetLocked() : resetInvalid();
    }

    return record;
  }
}
