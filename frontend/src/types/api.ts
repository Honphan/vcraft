import type {
  AllocationStatus,
  ArtworkStatus,
  BatchStatus,
  BidStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
  RfqStatus,
  StepKind,
  UserRole,
  UserStatus,
  WorkshopApproval,
} from './enums'

/** Kiểu dữ liệu trả về từ backend (JSON). Decimal của Prisma về dạng string. */

export interface Paginated<T> {
  items: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export interface PaginationParams {
  page?: number
  limit?: number
  q?: string
}

export interface ApiError {
  statusCode: number
  message: string | string[]
  error?: string
  /** Mã lỗi để frontend xử lý, ví dụ PASSWORD_CHANGE_REQUIRED */
  code?: string
}

export interface User {
  id: string
  email: string
  fullName: string
  role: UserRole
  status: UserStatus
  mustChangePassword: boolean
  createdAt: string
  updatedAt: string
}

export interface ImageAsset {
  id: string
  url: string
  alt: string | null
  sortOrder: number
}

export interface Workshop {
  id: string
  ownerId: string
  slug: string
  name: string
  story: string | null
  address: string | null
  latitude: string | null
  longitude: string | null
  visitingEnabled: boolean
  visitingHours: string | null
  approvalStatus: WorkshopApproval
  approvedAt: string | null
  /** Lý do ban quản lý từ chối, chỉ chủ xưởng và ban quản lý thấy */
  reviewNote?: string | null
  /** Chỉ có khi xem xưởng của mình, hoặc ban quản lý xem danh sách duyệt */
  contactPhone?: string | null
  bankBin?: string | null
  bankAccountNumber?: string | null
  bankAccountHolder?: string | null
  createdAt: string
  images?: ImageAsset[]
  certificates?: WorkshopCertificate[]
  owner?: Pick<User, 'fullName'> & Partial<Pick<User, 'id' | 'email' | 'status'>>
  artworks?: Artwork[]
}

/** Ngân hàng nhận được chuyển khoản qua VietQR */
export interface Bank {
  bin: string
  name: string
}

export interface WorkshopCertificate {
  id: string
  name: string
  issuer: string
  issuedOn: string | null
  imageUrl: string | null
  /** null khi ban quản lý chưa xác minh */
  verifiedAt: string | null
}

export interface WorkshopPin {
  id: string
  slug: string
  name: string
  address: string | null
  latitude: string
  longitude: string
  visitingEnabled: boolean
  visitingHours: string | null
  images: Pick<ImageAsset, 'url' | 'alt'>[]
}

export interface Artwork {
  id: string
  workshopId: string
  slug: string
  title: string
  theme: string | null
  story: string | null
  paperType: string | null
  technique: string | null
  displayPrice: string | null
  coverUrl: string | null
  /** Đang mở bán lẻ. Tắt thì chỉ nhận đặt sỉ qua báo giá */
  saleEnabled: boolean
  stockQuantity: number
  status: ArtworkStatus
  createdAt: string
  updatedAt: string
  workshop?: Pick<Workshop, 'id' | 'slug' | 'name'> & Partial<Pick<Workshop, 'address'>>
  images?: ImageAsset[]
  batches?: Pick<ProductionBatch, 'batchCode' | 'status' | 'completedAt'>[]
  _count?: { batches: number; orderItems: number }
}

export interface ProductionStep {
  id: string
  batchId: string
  kind: StepKind
  title: string
  description: string | null
  occurredAt: string
  sortOrder: number
  images: ImageAsset[]
}

export interface ProductionBatch {
  id: string
  artworkId: string
  batchCode: string
  quantity: number
  status: BatchStatus
  startedAt: string | null
  completedAt: string | null
  publicVisible: boolean
  createdAt: string
  artwork?: Pick<Artwork, 'id' | 'title' | 'slug'>
  steps?: ProductionStep[]
}

/** Dữ liệu trang truy xuất nguồn gốc (quét QR) */
export interface TraceData extends ProductionBatch {
  artwork: Artwork & {
    images: ImageAsset[]
    workshop: Pick<Workshop, 'slug' | 'name' | 'story' | 'address' | 'latitude' | 'longitude'> & {
      owner: { fullName: string }
    }
  }
  steps: ProductionStep[]
}

export interface Rfq {
  id: string
  buyerId: string
  artworkId: string | null
  title: string
  description: string | null
  quantity: number
  requiredDate: string | null
  deliveryAddress: string | null
  referenceImageUrl: string | null
  status: RfqStatus
  version: number
  sentAt: string | null
  acceptedAt: string | null
  deliveredAt: string | null
  cancelReason?: string | null
  createdAt: string
  artwork?: (Pick<Artwork, 'id' | 'title' | 'slug'> & Partial<Pick<Artwork, 'coverUrl'>>) | null
  buyer?: Pick<User, 'id' | 'fullName'> & Partial<Pick<User, 'email'>>
  invitations?: { id: string; workshopId: string; workshop: Pick<Workshop, 'id' | 'name' | 'slug'> }[]
  bids?: Bid[]
  _count?: { bids: number; invitations: number }
}

export interface Bid {
  id: string
  rfqId: string
  workshopId: string
  unitPrice: string
  offeredQuantity: number
  leadDays: number
  message: string | null
  status: BidStatus
  createdAt: string
  /** Khách chỉ thấy số điện thoại của xưởng đã chọn */
  workshop?: Pick<Workshop, 'id' | 'name' | 'slug' | 'contactPhone'>
  /** `buyer` chỉ có khi báo giá của xưởng đã được chọn */
  rfq?: Pick<Rfq, 'id' | 'title' | 'quantity' | 'status'> &
    Partial<Pick<Rfq, 'requiredDate' | 'deliveryAddress' | 'buyer'>>
  allocation?: OrderAllocation | null
}

export interface OrderAllocation {
  id: string
  bidId: string
  allocatedQuantity: number
  status: AllocationStatus
}

export interface OrderItemBatch {
  id: string
  batchCode: string
  status: BatchStatus
  completedAt: string | null
  publicVisible: boolean
  /** Ảnh QR truy xuất dạng data URL, chỉ có ở trang chi tiết khi lô đang bật công khai */
  qr: string | null
}

export interface OrderRefundImage {
  id: string
  url: string
}

export interface OrderRefund {
  id: string
  status: RefundStatus
  reason: string
  requestedAt: string
  /** Tài khoản nhận hoàn tiền của khách (xưởng chỉ thấy sau khi BQL chuyển yêu cầu) */
  bank: { bin: string; name: string; accountNumber: string; accountHolder: string } | null
  /** Nội dung chuyển khoản gợi ý khi xưởng hoàn tiền */
  transferContent: string | null
  /** Mã VietQR hoàn tiền dạng data URL, chỉ có ở trang chi tiết khi chờ xưởng chuyển khoản */
  transferQr: string | null
  /** Ảnh minh chứng khách tải lên */
  evidenceImages: OrderRefundImage[]
  forwardedAt: string | null
  adminNote: string | null
  workshopSubmittedAt: string | null
  workshopNote: string | null
  reference: string | null
  goodsReturned: boolean
  /** Ảnh biên lai giao dịch chuyển khoản do xưởng gửi lên */
  proofImages: OrderRefundImage[]
  resolvedAt: string | null
  rejection: string | null
  amount: string | null
}

/** Đơn mua lẻ, mỗi đơn thuộc một xưởng. Tiền là chuỗi hai số lẻ. */
export interface Order {
  id: string
  orderCode: string
  buyerId: string
  workshopId: string
  workshop: Pick<Workshop, 'name' | 'slug' | 'contactPhone'>
  receiverName: string
  receiverPhone: string
  deliveryAddress: string
  note: string | null
  shippingFee: string
  totalAmount: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  expiresAt: string | null
  confirmedAt: string | null
  paidAt: string | null
  /** Chỉ có khi đơn chuyển khoản còn chờ tiền */
  bankTransfer: {
    ready: boolean
    /** Hết hạn chuyển, xưởng chỉ còn đối soát khoản đã nhận */
    overdue: boolean
    bank: { name: string; accountNumber: string; accountHolder: string } | null
    amount: string
    content: string
    /** Ảnh VietQR dạng data URL, chỉ có ở trang chi tiết */
    qr: string | null
    /** Hạn khách chuyển tiền */
    payBy: string | null
    /** Hạn xưởng ghi nhận tiền, sau đó đơn tự huỷ */
    confirmBy: string | null
    instructions: string
  } | null
  refund: OrderRefund | null
  cancelledAt: string | null
  cancelReason: string | null
  createdAt: string
  items: {
    id: string
    artworkId: string
    artwork: Pick<Artwork, 'title' | 'slug'>
    batchId?: string | null
    batch?: OrderItemBatch | null
    quantity: number
    unitPrice: string
    lineTotal: string
  }[]
}

export interface NewsPost {
  id: string
  slug: string
  title: string
  body: string
  coverUrl: string | null
  isPublished: boolean
  publishedAt: string | null
  createdAt: string
  author?: { id: string; fullName: string }
}
