import {
  applyDecorators,
  HttpException,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ApiResponse } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { AppConfig } from '../../config/configuration.js';
import type { AuthUser } from '../types/auth-user.js';

type Group = keyof AppConfig['security']['limits'];
const GROUP = Symbol('rate-limit');
const windowMs = 60_000;
export const LimitRequests = (group: Group) =>
  applyDecorators(
    SetMetadata(GROUP, group),
    ApiResponse({
      status: 429,
      description: 'Quá nhiều yêu cầu. Thử lại sau số giây trong Retry-After.',
    }),
  );

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, number[]>();
  private nextCleanup = 0;

  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  canActivate(context: ExecutionContext) {
    const group = this.reflector.get<Group | undefined>(
      GROUP,
      context.getHandler(),
    );
    if (!group) return true;
    const http = context.switchToHttp();
    const request = http.getRequest<Request & { user?: AuthUser }>();
    const response = http.getResponse<Response>();
    // Chưa đăng nhập thì đếm theo IP, đã đăng nhập thì đếm theo tài khoản.
    const key = group + ':' + (request.user?.id ?? request.ip);
    const limit =
      this.config.getOrThrow<AppConfig['security']['limits']>(
        'security.limits',
      )[group];
    const now = Date.now();
    if (now >= this.nextCleanup) {
      for (const [id, times] of this.buckets) {
        if (times[times.length - 1] <= now - windowMs) this.buckets.delete(id);
      }
      this.nextCleanup = now + windowMs;
    }
    const recent = (this.buckets.get(key) ?? []).filter(
      (t) => t > now - windowMs,
    );
    if (recent.length >= limit) {
      response.setHeader(
        'Retry-After',
        Math.ceil((recent[0] + windowMs - now) / 1000),
      );
      throw new HttpException('Quá nhiều yêu cầu, vui lòng thử lại sau', 429);
    }
    recent.push(now);
    this.buckets.set(key, recent);
    return true;
  }
}
