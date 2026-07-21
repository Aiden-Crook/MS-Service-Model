import type { Metadata } from 'next'
import { Inter, Poppins, Lato } from 'next/font/google'
import { AuthProvider } from '@/lib/auth'
import { I18nProvider } from '@/lib/i18n-context'
import { DepartmentProvider } from '@/components/DepartmentProvider'
import { Toaster } from '@/components/ui/toaster'
import { ImpersonationBanner } from '@/components/ImpersonationBanner'
import { GlobalErrorHandler } from '@/components/GlobalErrorHandler'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import QueryProvider from '@/components/QueryProvider'
import { PluginRuntimeProvider } from '@/components/PluginRuntimeProvider'
import { OfflineSyncIndicator } from '@/components/OfflineSyncIndicator'
import { ServiceWorkerRegistration } from '@/components/ServiceWorkerRegistration'
import './globals.css'


const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const poppins = Poppins({
  subsets: ['latin'],
  variable: '--font-poppins',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

const lato = Lato({
  subsets: ['latin'],
  variable: '--font-lato',
  weight: ['100', '300', '400', '700', '900'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'BD-S Forms',
  description: 'Build powerful forms with BD-S Forms',
  keywords: ['forms', 'builder', 'workflow', 'automation'],
  authors: [{ name: 'BD-S Forms' }],
  icons: {
    icon: '/images/favicon.png',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'BD-S Forms',
  },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable} ${lato.variable}`} data-scroll-behavior="smooth">
      <body className={inter.className}>
        <ServiceWorkerRegistration />
        <GlobalErrorHandler />
        <ErrorBoundary>
          <PluginRuntimeProvider>
            <QueryProvider>
              <DepartmentProvider>
                <AuthProvider>
                  <I18nProvider>
                    <ImpersonationBanner />
                    {children}
                    <OfflineSyncIndicator />
                    <Toaster />
                  </I18nProvider>
                </AuthProvider>
              </DepartmentProvider>
            </QueryProvider>
          </PluginRuntimeProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}
