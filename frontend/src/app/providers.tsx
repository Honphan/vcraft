import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { queryClient } from '@/lib/query-client'

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        closeButton
        toastOptions={{ closeButtonAriaLabel: 'Đóng thông báo' }}
        position="top-right"
        offset={{ top: 88, right: 20 }}
        mobileOffset={{ top: 82, right: 12, left: 12 }}
      />
    </QueryClientProvider>
  )
}
