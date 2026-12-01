import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { AllocationStatus } from '../../../generated/prisma/enums.js';
import { VersionedDto } from '../../rfqs/dto/rfqs.dto.js';

export class AllocationItemDto {
  @IsUUID()
  bidId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  allocatedQuantity: number;
}

/** Buyer chấp nhận một hoặc nhiều bid và chia số lượng cho từng xưởng. */
export class AcceptBidsDto extends VersionedDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AllocationItemDto)
  items: AllocationItemDto[];
}

export class UpdateAllocationStatusDto {
  @IsIn([AllocationStatus.IN_PRODUCTION, AllocationStatus.COMPLETED])
  status: AllocationStatus;
}
