import {
  Body,
  BadRequestException,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiHeader,
  ApiTags,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiConflictResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { LimitRequests } from '../../common/guards/rate-limit.guard.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { CancelOrderDto } from './dto/cancel-order.dto.js';
import { AssignOrderItemBatchDto } from './dto/assign-item-batch.dto.js';
import { UserRole } from '../../generated/prisma/enums.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { PreviewCartDto } from './dto/preview-cart.dto.js';
import {
  ConfirmRefundDto,
  ForwardRefundDto,
  RefundReasonDto,
  RequestRefundDto,
  SubmitWorkshopRefundDto,
} from './dto/refund.dto.js';
import { OrdersService } from './orders.service.js';
import { ConfirmPaymentDto } from './dto/confirm-payment.dto.js';
import {
  ListOrdersQueryDto,
  ListRefundOrdersQueryDto,
} from './dto/list-orders-query.dto.js';
import {
  REFUND_IMAGE_LIMIT,
  refundUploadOptions,
} from '../../storage/upload.config.js';

function noBody(body: unknown) {
  if (
    body !== undefined &&
    (body === null ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).length)
  ) {
    throw new BadRequestException('Thao tác này không nhận dữ liệu trong body');
  }
}

@ApiTags('orders')
@ApiBearerAuth()
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('orders/mine')
  @Roles(UserRole.BUYER)
  @Header('Cache-Control', 'private, no-store')
  listMine(@CurrentUser() user: AuthUser, @Query() query: ListOrdersQueryDto) {
    return this.orders.list(user, query);
  }

  @Get('artisan/orders')
  @Roles(UserRole.ARTISAN)
  @Header('Cache-Control', 'private, no-store')
  listWorkshop(
    @CurrentUser() user: AuthUser,
    @Query() query: ListOrdersQueryDto,
  ) {
    return this.orders.list(user, query);
  }

  @Get('artisan/orders/refunds')
  @Roles(UserRole.ARTISAN)
  @Header('Cache-Control', 'private, no-store')
  workshopRefunds(
    @CurrentUser('id') ownerId: string,
    @Query() query: ListRefundOrdersQueryDto,
  ) {
    return this.orders.workshopRefunds(ownerId, query);
  }

  @Get('orders/:id')
  @Roles(UserRole.BUYER, UserRole.ARTISAN, UserRole.ADMIN)
  @Header('Cache-Control', 'private, no-store')
  detail(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.orders.detail(user, id);
  }

  @Post('artisan/orders/:id/payment')
  @Roles(UserRole.ARTISAN)
  @HttpCode(HttpStatus.OK)
  payment(
    @CurrentUser('id') ownerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmPaymentDto,
  ) {
    return this.orders.confirmPayment(ownerId, id, dto);
  }

  @Post('artisan/orders/:id/confirm')
  @Roles(UserRole.ARTISAN)
  @HttpCode(HttpStatus.OK)
  confirm(
    @CurrentUser('id') ownerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    noBody(body);
    return this.orders.advance(ownerId, id, 'confirm');
  }

  @Post('artisan/orders/:id/process')
  @Roles(UserRole.ARTISAN)
  @HttpCode(HttpStatus.OK)
  process(
    @CurrentUser('id') ownerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    noBody(body);
    return this.orders.advance(ownerId, id, 'process');
  }

  @Post('artisan/orders/:id/ship')
  @Roles(UserRole.ARTISAN)
  @HttpCode(HttpStatus.OK)
  ship(
    @CurrentUser('id') ownerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    noBody(body);
    return this.orders.advance(ownerId, id, 'ship');
  }

  @Post('artisan/orders/:id/deliver')
  @Roles(UserRole.ARTISAN)
  @HttpCode(HttpStatus.OK)
  deliver(
    @CurrentUser('id') ownerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    noBody(body);
    return this.orders.advance(ownerId, id, 'deliver');
  }

  @Patch('artisan/orders/:id/items/:itemId/batch')
  @Roles(UserRole.ARTISAN)
  assignItemBatch(
    @CurrentUser('id') ownerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: AssignOrderItemBatchDto,
  ) {
    return this.orders.assignItemBatch(ownerId, id, itemId, dto);
  }

  @Post('artisan/orders/:id/refunds/:refundId/submit')
  @Roles(UserRole.ARTISAN)
  @HttpCode(HttpStatus.OK)
  @LimitRequests('upload')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    required: true,
    description:
      'Xưởng gửi mã giao dịch hoàn tiền, ghi chú, xác nhận nhận lại tranh và ảnh biên lai chuyển khoản (1–5 ảnh) lên Ban quản lý duyệt.',
    schema: {
      type: 'object',
      required: ['reference', 'images'],
      properties: {
        reference: { type: 'string', minLength: 1, maxLength: 160 },
        note: { type: 'string', maxLength: 500 },
        goodsReturned: { type: 'boolean' },
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          minItems: 1,
          maxItems: REFUND_IMAGE_LIMIT,
        },
      },
    },
  })
  @UseInterceptors(
    FilesInterceptor('images', REFUND_IMAGE_LIMIT, refundUploadOptions),
  )
  submitWorkshopRefund(
    @CurrentUser('id') ownerId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() dto: SubmitWorkshopRefundDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    return this.orders.submitWorkshopRefund(
      ownerId,
      id,
      refundId,
      dto,
      files ?? [],
    );
  }

  @ApiServiceUnavailableResponse({
    description: 'Đã hết lượt thử, gửi lại cùng Idempotency-Key',
  })
  @ApiCreatedResponse({ description: 'Tạo đơn và trừ tồn kho một lần' })
  @ApiOkResponse({
    description: 'Trả đơn đã tạo khi gửi lại cùng khóa và nội dung',
  })
  @ApiConflictResponse({
    description:
      'Không đủ tồn, không đủ điều kiện bán hoặc khóa đã dùng cho nội dung khác',
  })
  @Post('orders')
  @Roles(UserRole.BUYER)
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    schema: {
      type: 'string',
      minLength: 1,
      maxLength: 128,
      pattern: '^[A-Za-z0-9._:-]+$',
    },
    description: 'Giữ nguyên key khi gửi lại cùng một ý định checkout.',
  })
  async create(
    @CurrentUser('id') buyerId: string,
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.orders.create(buyerId, dto, idempotencyKey);
    response.status(result.created ? HttpStatus.CREATED : HttpStatus.OK);
    return result.order;
  }

  @Post('orders/preview')
  @Roles(UserRole.BUYER)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    description:
      'Nhóm tranh mua trực tiếp theo xưởng, tách mẫu RFQ và tranh không còn đủ hàng. Không giữ kho.',
  })
  preview(@Body() dto: PreviewCartDto) {
    return this.orders.preview(dto);
  }

  @Post('orders/:id/refunds')
  @Roles(UserRole.BUYER, UserRole.ADMIN)
  @LimitRequests('upload')
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiBody({
    required: true,
    description:
      'Khách (hoặc BQL) gửi yêu cầu hoàn tiền kèm tài khoản ngân hàng nhận tiền và ảnh minh chứng (bắt buộc 1–5 ảnh với khách mua).',
    schema: {
      type: 'object',
      required: ['reason', 'bankBin', 'bankAccountNumber', 'bankAccountHolder'],
      properties: {
        reason: { type: 'string', minLength: 1, maxLength: 500 },
        bankBin: { type: 'string', minLength: 6, maxLength: 6 },
        bankAccountNumber: { type: 'string', minLength: 6, maxLength: 19 },
        bankAccountHolder: { type: 'string', minLength: 2, maxLength: 100 },
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          minItems: 1,
          maxItems: REFUND_IMAGE_LIMIT,
        },
      },
    },
  })
  @UseInterceptors(
    FilesInterceptor('images', REFUND_IMAGE_LIMIT, refundUploadOptions),
  )
  requestRefund(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RequestRefundDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    return this.orders.requestRefund(user, id, dto, files ?? []);
  }

  @Get('orders/:id/refunds/:refundId/images/:imageId')
  @Roles(UserRole.BUYER, UserRole.ARTISAN, UserRole.ADMIN)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  refundImage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.orders.refundImage(user, id, refundId, imageId);
  }

  @Get('admin/orders')
  @Roles(UserRole.ADMIN)
  @Header('Cache-Control', 'private, no-store')
  listAll(@CurrentUser() user: AuthUser, @Query() query: ListOrdersQueryDto) {
    return this.orders.list(user, query);
  }

  @Get('admin/orders/refunds')
  @Roles(UserRole.ADMIN)
  @Header('Cache-Control', 'private, no-store')
  pendingRefunds(@Query() query: ListRefundOrdersQueryDto) {
    return this.orders.pendingRefunds(query);
  }

  @Post('admin/orders/:id/refunds/:refundId/forward')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    description:
      'Ban quản lý chấp nhận yêu cầu hoàn tiền và chuyển sang xưởng để thực hiện hoàn tiền.',
  })
  forwardRefund(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() dto: ForwardRefundDto,
  ) {
    return this.orders.forwardRefund(adminId, id, refundId, dto);
  }

  @Post('admin/orders/:id/refunds/:refundId/return-to-workshop')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    description:
      'Ban quản lý yêu cầu xưởng kiểm tra và gửi lại thông tin giao dịch hoàn tiền.',
  })
  returnRefundToWorkshop(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() dto: RefundReasonDto,
  ) {
    return this.orders.returnRefundToWorkshop(
      adminId,
      id,
      refundId,
      dto.reason,
    );
  }

  @Post('admin/orders/:id/refunds/:refundId/confirm')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    description:
      'Ban quản lý duyệt thông tin giao dịch hoàn tiền xưởng đã gửi, hủy đơn và trả tồn kho một lần.',
  })
  confirmRefund(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() dto: ConfirmRefundDto,
  ) {
    return this.orders.resolveRefund(adminId, id, refundId, dto);
  }

  @Post('admin/orders/:id/refunds/:refundId/reject')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  rejectRefund(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() dto: RefundReasonDto,
  ) {
    return this.orders.resolveRefund(adminId, id, refundId, dto);
  }

  @Post('orders/:id/cancel')
  @Roles(UserRole.BUYER)
  @HttpCode(HttpStatus.OK)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelOrderDto,
  ) {
    return this.orders.cancel(user, id, dto);
  }

  @Post('artisan/orders/:id/cancel')
  @Roles(UserRole.ARTISAN)
  @HttpCode(HttpStatus.OK)
  cancelAsArtisan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelOrderDto,
  ) {
    return this.orders.cancel(user, id, dto);
  }

  @Post('admin/orders/:id/cancel')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  cancelAsAdmin(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelOrderDto,
  ) {
    return this.orders.cancel(user, id, dto);
  }
}
