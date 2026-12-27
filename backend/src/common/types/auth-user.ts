import type { UserRole } from '../../generated/prisma/enums.js';

/** Payload trong access token. */
export interface JwtPayload {
  sub: string;
  tokenVersion: number;
  email: string;
  role: UserRole;
}

/** Thông tin user gắn vào request sau khi xác thực. */
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  /** Đang dùng mật khẩu tạm do BQL cấp */
  mustChangePassword?: boolean;
}
