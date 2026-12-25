import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { AppProviders } from '@/app/providers'
import { router } from '@/app/router'
import { AppLoading } from '@/components/common/AppLoading'
import { restoreSession } from '@/lib/api-client'
import './index.css'

const root = createRoot(document.getElementById('root')!)
root.render(<AppLoading />)

void restoreSession().then(() => {
  root.render(
    <StrictMode>
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  )
})
