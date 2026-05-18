import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { Home } from './pages/Home'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60 * 5 } },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Home />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: '#0e1018',
            border: '1px solid #1e2130',
            color: '#f3f4f6',
            fontSize: 13,
          },
        }}
      />
    </QueryClientProvider>
  )
}
