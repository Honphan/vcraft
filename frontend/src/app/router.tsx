import {
  Building2,
  ClipboardList,
  FileText,
  Image,
  LayoutDashboard,
  Newspaper,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Undo2,
  Users,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppLoading } from '@/components/common/AppLoading'
import { PendingOrdersBadge } from '@/features/orders/components/PendingOrdersBadge'
import { PendingWorkshopRefundsBadge } from '@/features/orders/components/PendingWorkshopRefundsBadge'
import { DashboardLayout, type DashboardNavItem } from '@/layouts/DashboardLayout'
import { PublicLayout } from '@/layouts/PublicLayout'
import { RequireRole } from '@/routes/RequireRole'
import { UserRole } from '@/types/enums'

/** Tách code theo trang: mỗi page là một chunk riêng, chỉ tải khi vào route. */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
})

const artisanNav: DashboardNavItem[] = [
  { to: '/artisan', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/artisan/profile', label: 'Hồ sơ xưởng', icon: Building2 },
  { to: '/artisan/artworks', label: 'Tác phẩm', icon: Image },
  { to: '/artisan/batches', label: 'Lô sản xuất & QR', icon: QrCode },
  { to: '/artisan/orders', label: 'Đơn bán lẻ', icon: ShoppingBag, badge: PendingOrdersBadge },
  { to: '/artisan/refunds', label: 'Hoàn tiền', icon: Undo2, badge: PendingWorkshopRefundsBadge },
  { to: '/artisan/invitations', label: 'Yêu cầu báo giá', icon: ClipboardList },
]

const buyerNav: DashboardNavItem[] = [
  { to: '/buyer', label: 'Yêu cầu báo giá', icon: ClipboardList, end: true },
  { to: '/buyer/rfqs/new', label: 'Tạo yêu cầu mới', icon: FileText },
  { to: '/buyer/orders', label: 'Đơn hàng của tôi', icon: ShoppingBag },
]

const adminNav: DashboardNavItem[] = [
  { to: '/admin', label: 'Duyệt xưởng', icon: ShieldCheck, end: true },
  { to: '/admin/rfqs', label: 'Điều phối đơn sỉ', icon: ClipboardList },
  { to: '/admin/orders', label: 'Đơn bán lẻ', icon: ShoppingBag },
  { to: '/admin/refunds', label: 'Hoàn tiền', icon: Undo2 },
  { to: '/admin/users', label: 'Tài khoản', icon: Users },
  { to: '/admin/news', label: 'Tin tức', icon: Newspaper },
]

export const router = createBrowserRouter([
  {
    hydrateFallbackElement: <AppLoading />,
    element: <PublicLayout />,
    children: [
      { index: true, lazy: page(() => import('@/features/home/pages/HomePage')) },
      { path: 'artworks', lazy: page(() => import('@/features/artworks/pages/ArtworkListPage')) },
      { path: 'artworks/:slug', lazy: page(() => import('@/features/artworks/pages/ArtworkDetailPage')) },
      { path: 'workshops', lazy: page(() => import('@/features/workshops/pages/WorkshopListPage')) },
      { path: 'workshops/:slug', lazy: page(() => import('@/features/workshops/pages/WorkshopDetailPage')) },
      { path: 'map', lazy: page(() => import('@/features/map/pages/VillageMapPage')) },
      { path: 'trace', lazy: page(() => import('@/features/traceability/pages/TraceLookupPage')) },
      { path: 'trace/:batchCode', lazy: page(() => import('@/features/traceability/pages/TraceLandingPage')) },
      { path: 'news', lazy: page(() => import('@/features/news/pages/NewsListPage')) },
      { path: 'news/:slug', lazy: page(() => import('@/features/news/pages/NewsDetailPage')) },
      { path: 'login', lazy: page(() => import('@/features/auth/pages/LoginPage')) },
      { path: 'register', lazy: page(() => import('@/features/auth/pages/RegisterPage')) },
      {
        path: 'account/password',
        element: <RequireRole roles={Object.values(UserRole)} />,
        children: [{ index: true, lazy: page(() => import('@/features/auth/pages/ChangePasswordPage')) }],
      },
      { path: '*', lazy: page(() => import('@/features/home/pages/NotFoundPage')) },
    ],
  },
  {
    hydrateFallbackElement: <AppLoading />,
    path: 'artisan',
    element: <RequireRole roles={[UserRole.ARTISAN]} />,
    children: [
      {
        element: <DashboardLayout nav={artisanNav} />,
        children: [
          { index: true, lazy: page(() => import('@/features/artisan/pages/ArtisanHomePage')) },
          { path: 'profile', lazy: page(() => import('@/features/workshops/pages/WorkshopProfilePage')) },
          { path: 'artworks', lazy: page(() => import('@/features/artworks/pages/MyArtworksPage')) },
          { path: 'artworks/new', lazy: page(() => import('@/features/artworks/pages/ArtworkFormPage')) },
          { path: 'artworks/:id/edit', lazy: page(() => import('@/features/artworks/pages/ArtworkFormPage')) },
          { path: 'batches', lazy: page(() => import('@/features/traceability/pages/BatchListPage')) },
          { path: 'batches/:id', lazy: page(() => import('@/features/traceability/pages/BatchDetailPage')) },
          { path: 'orders', lazy: page(() => import('@/features/orders/pages/WorkshopOrdersPage')) },
          { path: 'orders/:id', lazy: page(() => import('@/features/orders/pages/OrderDetailPage')) },
          { path: 'refunds', lazy: page(() => import('@/features/orders/pages/WorkshopRefundsPage')) },
          { path: 'invitations', lazy: page(() => import('@/features/bids/pages/InvitationsPage')) },
        ],
      },
    ],
  },
  {
    hydrateFallbackElement: <AppLoading />,
    path: 'buyer',
    element: <RequireRole roles={[UserRole.BUYER]} />,
    children: [
      {
        element: <DashboardLayout nav={buyerNav} />,
        children: [
          { index: true, lazy: page(() => import('@/features/rfqs/pages/MyRfqsPage')) },
          { path: 'rfqs/new', lazy: page(() => import('@/features/rfqs/pages/RfqCreatePage')) },
          { path: 'rfqs/:id', lazy: page(() => import('@/features/rfqs/pages/RfqDetailPage')) },
          { path: 'rfqs/:id/edit', lazy: page(() => import('@/features/rfqs/pages/RfqEditPage')) },
          { path: 'orders', lazy: page(() => import('@/features/orders/pages/MyOrdersPage')) },
          { path: 'orders/:id', lazy: page(() => import('@/features/orders/pages/OrderDetailPage')) },
        ],
      },
    ],
  },
  {
    hydrateFallbackElement: <AppLoading />,
    path: 'admin',
    element: <RequireRole roles={[UserRole.ADMIN]} />,
    children: [
      {
        element: <DashboardLayout nav={adminNav} />,
        children: [
          { index: true, lazy: page(() => import('@/features/admin/pages/WorkshopApprovalsPage')) },
          { path: 'rfqs', lazy: page(() => import('@/features/admin/pages/AdminRfqsPage')) },
          { path: 'rfqs/:id', lazy: page(() => import('@/features/rfqs/pages/RfqDetailPage')) },
          { path: 'orders', lazy: page(() => import('@/features/orders/pages/AdminOrdersPage')) },
          { path: 'orders/:id', lazy: page(() => import('@/features/orders/pages/OrderDetailPage')) },
          { path: 'refunds', lazy: page(() => import('@/features/orders/pages/RefundsPage')) },
          { path: 'users', lazy: page(() => import('@/features/admin/pages/UsersPage')) },
          { path: 'news', lazy: page(() => import('@/features/admin/pages/NewsManagePage')) },
        ],
      },
    ],
  },
])
