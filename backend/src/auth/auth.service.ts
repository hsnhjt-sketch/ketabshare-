import {
  ConflictException,
  Injectable,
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

  private async issueTokens(userId: string, username: string) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, username, tokenType: 'access' },
      { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'), expiresIn: this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m') as never },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, tokenType: 'refresh' },
      { secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'), expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '30d') as never },
    );
    await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: this.digest(refreshToken) } });
    return { accessToken, refreshToken, tokenType: 'Bearer' };
  }

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user || !user.passwordHash || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid username or password');
    }
    const valid = await compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid username or password');
    const tokens = await this.issueTokens(user.id, user.username);
    return { ...tokens, mustChangePassword: user.mustChangePassword, role: user.role, username: user.username, displayName: user.displayName };
  }

  async provisionUser(dto: ProvisionUserDto, actorId: string) {
    const existing = await this.prisma.user.findUnique({ where: { username: dto.username } });
    if (existing) throw new ConflictException('Username already exists');
    const passwordHash = await hash(dto.initialPassword, 12);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: dto.username,
          displayName: dto.displayName,
          phone: dto.phone,
          passwordHash,
          mustChangePassword: true,
          role: 'MEMBER',
        },
        select: { id: true, username: true, displayName: true, phone: true, mustChangePassword: true, role: true, createdAt: true },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          targetUserId: user.id,
          action: 'USER_CREATED',
          details: { username: user.username, role: user.role },
        },
      });
      return { message: 'Account created. Deliver the initial password to the user securely.', user };
    });
  }

  async listUsers() {
    return this.prisma.user.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        username: true,
        displayName: true,
        phone: true,
        status: true,
        role: true,
        mustChangePassword: true,
        createdAt: true,
      },
    });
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
      return this.issueTokens(user.id, user.username);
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
      select: { id: true, username: true, displayName: true, phone: true, status: true, role: true, mustChangePassword: true, createdAt: true },
    });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException();
    return user;
  }
}
