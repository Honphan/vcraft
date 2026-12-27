import {
  Body,
  ForbiddenException,
  Header,
  Req,
  Res,
  UnauthorizedException,
  UnsupportedMediaTypeException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { AppConfig } from '../../config/configuration.js';
import { AllowBeforePasswordChange } from '../../common/guards/password-change.guard.js';
import { LimitRequests } from '../../common/guards/rate-limit.guard.js';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiHeader,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { AuthService } from './auth.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  private get security() {
    return this.config.getOrThrow<AppConfig['security']>('security');
  }

  private issueCookie(
    res: Response,
    session: Awaited<ReturnType<AuthService['login']>>,
  ) {
    const { refreshToken, ...body } = session;
    const { cookie, refreshDays } = this.security;
    res.cookie('vcraft_refresh', refreshToken, {
      ...cookie,
      maxAge: refreshDays * 86_400_000,
    });
    return body;
  }

  private readCookie(req: Request) {
    // Header riêng buộc trình duyệt khác origin thực hiện CORS preflight.
    if (req.get('X-Vcraft-Session') !== '1')
      throw new ForbiddenException('Thiếu xác nhận phiên');
    return /(?:^|;\s*)vcraft_refresh=([A-Za-z0-9_-]{64})(?:;|$)/.exec(
      req.headers.cookie ?? '',
    )?.[1];
  }

  @Public()
  @Post('register')
  @LimitRequests('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  @LimitRequests('login')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!req.is('application/json'))
      throw new UnsupportedMediaTypeException('Cần gửi JSON');
    return this.issueCookie(res, await this.auth.login(dto));
  }

  @Public()
  @Post('refresh')
  @ApiCookieAuth('session')
  @ApiHeader({ name: 'X-Vcraft-Session', required: true, example: '1' })
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = this.readCookie(req);
    if (!token) throw new UnauthorizedException('Thiếu phiên đăng nhập');
    return this.issueCookie(res, await this.auth.refresh(token));
  }

  @Public()
  @Post('logout')
  @ApiCookieAuth('session')
  @ApiHeader({ name: 'X-Vcraft-Session', required: true, example: '1' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = this.readCookie(req);
    if (token) await this.auth.logout(token);
    res.clearCookie('vcraft_refresh', this.security.cookie);
  }

  @Public()
  @Post('forgot-password')
  @LimitRequests('password')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @LimitRequests('password')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @ApiBearerAuth()
  @Post('change-password')
  @AllowBeforePasswordChange()
  @LimitRequests('password')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.issueCookie(res, await this.auth.changePassword(userId, dto));
  }

  @ApiBearerAuth()
  @AllowBeforePasswordChange()
  @Get('me')
  me(@CurrentUser('id') userId: string) {
    return this.auth.me(userId);
  }
}
