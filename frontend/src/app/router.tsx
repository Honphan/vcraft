import {
  Building2,
  ClipboardList,
  FileText,
  Image,
  LayoutDashboard,
  Newspaper,
  Package,
  QrCode,
  ShieldCheck,
  Users,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router-dom'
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
  { to: '/artisan/orders', label: 'Đơn hàng của xưởng', icon: Package },
  { to: '/artisan/profile', label: 'Hồ sơ xưởng', icon: Building2 },
  { to: '/artisan/artworks', label: 'Tác phẩm', icon: Image },
  { to: '/artisan/batches', label: 'Lô sản xuất & QR', icon: QrCode },
  { to: '/artisan/invitations', label: 'Yêu cầu báo giá', icon: ClipboardList },
]

const buyerNav: DashboardNavItem[] = [
  { to: '/buyer/orders', label: 'Đơn mua của tôi', icon: Package },
  { to: '/buyer', label: 'Yêu cầu báo giá', icon: ClipboardList, end: true },
  { to: '/buyer/rfqs/new', label: 'Tạo yêu cầu mới', icon: FileText },
]

const orderRoutes = [
  { path: 'orders', lazy: page(() => import('@/features/orders/pages/OrdersPage')) },
  { path: 'orders/:id', lazy: page(() => import('@/features/orders/pages/OrderDetailPage')) },
]

const adminNav: DashboardNavItem[] = [
  { to: '/admin', label: 'Duyệt xưởng', icon: ShieldCheck, end: true },
  { to: '/admin/users', label: 'Tài khoản', icon: Users },
  { to: '/admin/news', label: 'Tin tức', icon: Newspaper },
]

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, lazy: page(() => import('@/features/home/pages/HomePage')) },
      { path: 'artworks', lazy: page(() => import('@/features/artworks/pages/ArtworkListPage')) },
      { path: 'artworks/:slug', lazy: page(() => import('@/features/artworks/pages/ArtworkDetailPage')) },
      { path: 'workshops', lazy: page(() => import('@/features/workshops/pages/WorkshopListPage')) },
      { path: 'workshops/:slug', lazy: page(() => import('@/features/workshops/pages/WorkshopDetailPage')) },
      { path: 'map', lazy: page(() => import('@/features/map/pages/VillageMapPage')) },
      { path: 'trace/:batchCode', lazy: page(() => import('@/features/traceability/pages/TraceLandingPage')) },
      { path: 'news', lazy: page(() => import('@/features/news/pages/NewsListPage')) },
      { path: 'news/:slug', lazy: page(() => import('@/features/news/pages/NewsDetailPage')) },
      { path: 'login', lazy: page(() => import('@/features/auth/pages/LoginPage')) },
      { path: 'register', lazy: page(() => import('@/features/auth/pages/RegisterPage')) },
      { path: '*', lazy: page(() => import('@/features/home/pages/NotFoundPage')) },
    ],
  },
  {
    path: 'artisan',
    element: <RequireRole roles={[UserRole.ARTISAN]} />,
    children: [
      {
        element: <DashboardLayout nav={artisanNav} />,
        children: [
          { index: true, lazy: page(() => import('@/features/artisan/pages/ArtisanHomePage')) },
          ...orderRoutes,
          { path: 'profile', lazy: page(() => import('@/features/workshops/pages/WorkshopProfilePage')) },
          { path: 'artworks', lazy: page(() => import('@/features/artworks/pages/MyArtworksPage')) },
          { path: 'artworks/new', lazy: page(() => import('@/features/artworks/pages/ArtworkFormPage')) },
          { path: 'batches', lazy: page(() => import('@/features/traceability/pages/BatchListPage')) },
          { path: 'batches/:id', lazy: page(() => import('@/features/traceability/pages/BatchDetailPage')) },
          { path: 'invitations', lazy: page(() => import('@/features/bids/pages/InvitationsPage')) },
        ],
      },
    ],
  },
  {
    path: 'buyer',
    element: <RequireRole roles={[UserRole.BUYER]} />,
    children: [
      {
        element: <DashboardLayout nav={buyerNav} />,
        children: [
          { index: true, lazy: page(() => import('@/features/rfqs/pages/MyRfqsPage')) },
          { path: 'checkout', lazy: page(() => import('@/features/orders/pages/CheckoutPage')) },
          ...orderRoutes,
          { path: 'rfqs/new', lazy: page(() => import('@/features/rfqs/pages/RfqCreatePage')) },
          { path: 'rfqs/:id', lazy: page(() => import('@/features/rfqs/pages/RfqDetailPage')) },
        ],
      },
    ],
  },
  {
    path: 'admin',
    element: <RequireRole roles={[UserRole.ADMIN]} />,
    children: [
      {
        element: <DashboardLayout nav={adminNav} />,
        children: [
          { index: true, lazy: page(() => import('@/features/admin/pages/WorkshopApprovalsPage')) },
          { path: 'users', lazy: page(() => import('@/features/admin/pages/UsersPage')) },
          { path: 'news', lazy: page(() => import('@/features/admin/pages/NewsManagePage')) },
        ],
      },
    ],
  },
])
