'use client'

import { useSyncBridge } from '@/components/app/use-sync-bridge'
import { useState } from 'react'
import { useLibrarySync } from '@/components/library/use-library-sync'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  )
  useSyncBridge(client)
  useLibrarySync(client)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
