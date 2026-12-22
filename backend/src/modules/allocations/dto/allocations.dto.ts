import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { AllocationStatus } from '../../../generated/prisma/enums.js';
import { VersionedDto } from '../../rfqs/dto/rfqs.dto.js';

class AllocationQuantityDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  allocatedQuantity: number;
}

export class AllocationItemDto extends AllocationQuantityDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsUUID()
  bidId: string;
}

export class WorkshopAllocationItemDto extends AllocationQuantityDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsUUID()
  workshopId: string;
}

export class AllocateWorkshopsDto extends VersionedDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique(
    (item: WorkshopAllocationItemDto | null | undefined) => item?.workshopId,
    {
      message: 'Mỗi xưởng chỉ được phân bổ một lần',
    },
  )
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => WorkshopAllocationItemDto)
  items: WorkshopAllocationItemDto[];
}

/** Buyer chỉ chọn báo giá. Admin phân bổ riêng sau khi chấp nhận. */
export class AcceptBidsDto extends VersionedDto {
  @IsArray()
  @ArrayMinSize(1)
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value.map((id) => (typeof id === 'string' ? id.toLowerCase() : id))
      : value,
  )
  @ArrayUnique()
  @IsUUID('all', { each: true })
  bidIds: string[];
}

export class AllocateBidsDto extends VersionedDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((item: AllocationItemDto | null | undefined) => item?.bidId, {
    message: 'Mỗi báo giá chỉ được phân bổ một lần',
  })
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => AllocationItemDto)
  items: AllocationItemDto[];
}

export class UpdateAllocationStatusDto {
  @IsIn([AllocationStatus.IN_PRODUCTION, AllocationStatus.COMPLETED])
  status: AllocationStatus;
}
