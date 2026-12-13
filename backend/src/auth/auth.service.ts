import { Injectable, ServiceUnavailableException, TooManyRequestsException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private digest(value: string): string {
    return createHash('sha256')
      .update(`${this.config.getOrThrow<string>('JWT_ACCESS_SECRET')}:${value}`)
      .digest('hex');
  }

  async requestOtp(phone: string) {
    if (this.config.get<string>('NODE_ENV') === 'production') {
      throw new ServiceUnavailableException('SMS delivery is not configured yet');
    }
    const now = new Date();
    const recent = await this.prisma.otpChallenge.count({
      where: { phone, createdAt: { gte: new Date(now.getTime() - 10 * 60_000) } },
    });
    if (recent >= 5) throw new TooManyRequestsException('OTP request limit reached');

    const configuredCode = this.config.get<string>('OTP_DEV_FIXED_CODE');
    const code = this.config.get<string>('NODE_ENV') !== 'production' && configuredCode
      ? configuredCode
      : randomInt(0, 1_000_000).toString().padStart(6, '0');
    const ttl = Number(this.config.get<string>('OTP_TTL_SECONDS', '120'));

    await this.prisma.otpChallenge.create({
      data: {
        phone,
        codeHash: this.digest(`${phone}:${code}`),
        expiresAt: new Date(now.getTime() + ttl * 1000),
      },
    });

    return { message: 'Verification code created for development.', devCode: code, expiresIn: ttl };
  }

  async verifyOtp(phone: string, code: string) {
    const challenge = await this.prisma.otpChallenge.findFirst({
      where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge || challenge.attempts >= Number(this.config.get('OTP_MAX_ATTEMPTS', 5))) {
      throw new UnauthorizedException('Invalid or expired verification code');
    }
    const expected = Buffer.from(challenge.codeHash, 'hex');
    const actual = Buffer.from(this.digest(`${phone}:${code}`), 'hex');
    const valid = expected.length === actual.length && timingSafeEqual(expected, actual);
    await this.prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 }, ...(valid ? { consumedAt: new Date() } : {}) },
    });
    if (!valid) throw new UnauthorizedException('Invalid or expired verification code');

    const user = await this.prisma.user.upsert({ where: { phone }, create: { phone }, update: {} });
    if (user.status !== 'ACTIVE') throw new UnauthorizedException('User account is not active');
    return this.issueTokens(user.id, user.phone);
  }

  private async issueTokens(userId: string, phone: string) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, phone, tokenType: 'access' },
      { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'), expiresIn: this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m') as never },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, tokenType: 'refresh' },
      { secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'), expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '30d') as never },
    );
    await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: this.digest(refreshToken) } });
    return { accessToken, refreshToken, tokenType: 'Bearer' };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) throw new UnauthorizedException('Refresh token is required');
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; tokenType: string }>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
      if (payload.tokenType !== 'refresh' || !payload.sub) throw new Error('Invalid token');
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.status !== 'ACTIVE' || !user.refreshTokenHash) throw new Error('Invalid session');
      const stored = Buffer.from(user.refreshTokenHash, 'hex');
      const supplied = Buffer.from(this.digest(refreshToken), 'hex');
      if (stored.length !== supplied.length || !timingSafeEqual(stored, supplied)) throw new Error('Invalid session');
      return this.issueTokens(user.id, user.phone);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async logout(userId: string) {
    await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: null } });
    return { message: 'Signed out successfully' };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, phone: true, displayName: true, avatarUrl: true, bio: true, province: true, city: true, status: true, createdAt: true },
    });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException();
    return user;
  }
}
