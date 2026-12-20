import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Inter, Noto_Serif_Georgian } from 'next/font/google';
import './globals.css';

const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin'],
  display: 'swap',
});

const notoSerifGeorgian = Noto_Serif_Georgian({
  variable: '--font-serif',
  subsets: ['georgian'],
  weight: ['400', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  applicationName: 'tlaab',
  title: {
    default: 'tlaab',
    template: '%s | tlaab',
  },
  description: 'სუფთა, მინიმალისტური სივრცე სტატიებისა და ესეების კითხვისთვის.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://tlaab.com'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'tlaab — ცნობიერება',
    description: 'ცნობიერების ხელოვნება - ციფრულ სივრცეში',
    url: '/',
    siteName: 'tlaab.com',
    locale: 'ka_GE',
    type: 'website',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
  reader,
}: Readonly<{
  children: React.ReactNode;
  reader?: React.ReactNode;
}>) {
  return (
    <html
      lang="ka"
      className={`${inter.variable} ${notoSerifGeorgian.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  const saved = localStorage.getItem('theme');
                  if (saved === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else if (saved === 'light') {
                    document.documentElement.classList.add('light');
                  }
                } catch (e) {}
              })()
            `,
          }}
        />
      </head>
      <body className="min-h-full font-sans bg-[var(--background)] text-[var(--foreground)] selection:bg-neutral-200 dark:selection:bg-neutral-800">
        <Suspense fallback={null}>
          {children}
        </Suspense>
        <Suspense fallback={null}>
          {reader}
        </Suspense>
      </body>
    </html>
  );
}
