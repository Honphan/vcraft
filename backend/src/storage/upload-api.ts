import { LimitRequests } from '../common/guards/rate-limit.guard.js';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiResponse } from '@nestjs/swagger';
import { MAX_IMAGES_PER_REQUEST } from './upload.config.js';

export function ApiImageUpload(
  single = false,
  maxItems = MAX_IMAGES_PER_REQUEST,
) {
  const name = single ? 'image' : 'images';
  const file = { type: 'string', format: 'binary' } as const;
  return applyDecorators(
    LimitRequests('upload'),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      required: true,
      description:
        'JPEG, PNG hoặc WebP tĩnh, tối đa 10 MiB mỗi ảnh, 400–6000 px mỗi chiều và tối đa 20 MP.',
      schema: {
        type: 'object',
        required: [name],
        additionalProperties: false,
        properties: {
          [name]: single
            ? file
            : {
                type: 'array',
                items: file,
                minItems: 1,
                maxItems,
              },
        },
      },
    }),
    ApiResponse({ status: 413, description: 'Ảnh vượt giới hạn dung lượng' }),
    ApiResponse({
      status: 415,
      description: 'Định dạng hoặc MIME không hợp lệ',
    }),
    ApiResponse({ status: 422, description: 'Không giải mã được ảnh' }),
    ApiResponse({ status: 503, description: 'Chưa cấu hình kho ảnh riêng tư' }),
    ApiResponse({ status: 502, description: 'Cloudinary từ chối upload' }),
  );
}
