import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { createHash, timingSafeEqual } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { ProvisionUserDto } from './dto/provision-user.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private digest(value: string): string {
    return createHash('sha256')
      .update(`${this.config.getOrThrow<string>('JWT_REFRESH_SECRET')}:${value}`)
      .digest('hex');
  }

  private async issueTokens(userId: string, employeeCode: string) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, employeeCode, tokenType: 'access' },
      { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'), expiresIn: this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m') as never },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, tokenType: 'refresh' },
      { secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'), expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '30d') as never },
    );
    await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: this.digest(refreshToken) } });
    return { accessToken, refreshToken, tokenType: 'Bearer' };
  }

  async login(employeeCode: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { employeeCode } });
    if (!user || !user.passwordHash || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid employee code or password');
    }
    const valid = await compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid employee code or password');
    const tokens = await this.issueTokens(user.id, user.employeeCode);
    return { ...tokens, mustChangePassword: user.mustChangePassword };
  }

  async provisionUser(dto: ProvisionUserDto, suppliedKey?: string) {
    const expectedKey = this.config.get<string>('ACCOUNT_PROVISIONING_KEY');
    if (!expectedKey || !suppliedKey) {
      throw new ServiceUnavailableException('Account provisioning is not configured');
    }
    const expected = Buffer.from(expectedKey);
    const supplied = Buffer.from(suppliedKey);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      throw new UnauthorizedException('Invalid provisioning credentials');
    }
    const existing = await this.prisma.user.findUnique({ where: { employeeCode: dto.employeeCode } });
    if (existing) throw new ConflictException('Employee account already exists');
    const passwordHash = await hash(dto.initialPassword, 12);
    const user = await this.prisma.user.create({
      data: {
        employeeCode: dto.employeeCode,
        displayName: dto.displayName,
        phone: dto.phone,
        passwordHash,
        mustChangePassword: true,
      },
      select: { id: true, employeeCode: true, displayName: true, mustChangePassword: true },
    });
    return { message: 'Account created. Deliver the initial password to the employee securely.', user };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.passwordHash || !(await compare(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const passwordHash = await hash(newPassword, 12);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: false, refreshTokenHash: null },
    });
    return { message: 'Password changed. Sign in again to continue.' };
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
      return this.issueTokens(user.id, user.employeeCode);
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
      select: { id: true, employeeCode: true, displayName: true, phone: true, status: true, mustChangePassword: true, createdAt: true },
    });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException();
    return user;
  }
}
