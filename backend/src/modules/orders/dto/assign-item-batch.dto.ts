import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';

export class AssignOrderItemBatchDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'ID lô sản xuất thuộc cùng tác phẩm, hoặc null để bỏ gắn lô trước khi giao hàng',
  })
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  batchId: string | null;
}
