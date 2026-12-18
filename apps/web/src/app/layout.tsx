// apps/web/src/app/layout.tsx
import type { Metadata, Viewport } from 'next';
import { Sora, DM_Sans, JetBrains_Mono, Noto_Nastaliq_Urdu } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import '@/styles/globals.css';
import ConditionalShell from '@/components/layout/ConditionalShell';
import { AuthProvider } from '@/components/providers/AuthProvider';
import SiteBlockGate from '@/components/shared/SiteBlockGate';

const sora = Sora({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-sora',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const notoNastaliqUrdu = Noto_Nastaliq_Urdu({
  subsets: ['arabic'],
  weight: ['400', '700'],
  variable: '--font-urdu',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0B0B0B' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0B0B' },
  ],
};

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
const yandexVerification = process.env.NEXT_PUBLIC_YANDEX_SITE_VERIFICATION;
const fbVerification = process.env.NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL('https://khanhub.com.pk'),

  title: {
    default: "Khan Hub - Empowering Lives Through Care | Pakistan's Leading Welfare Organization",
    template: '%s | Khan Hub',
  },

  description:
    "Khan Hub is Pakistan's leading digital-first social welfare organization transforming healthcare, education, medical diplomas, rehabilitation, orphan care, old age support (Sukoon), and job placements across Vehari, Multan, Lahore, and Punjab.",

  keywords: [
    'Khan Hub',
    'Khan Hub Welfare',
    'medical diploma courses in Pakistan 2027',
    'Khan Hub Educational Complex Vehari',
    'NGO in Pakistan',
    'best welfare organization Pakistan',
    'rehabilitation center Vehari Punjab',
    'job center placement Pakistan',
    'donate zakat sadqah online',
  ],

  authors: [{ name: 'Khan Hub', url: 'https://khanhub.com.pk' }],
  creator: 'Khan Hub',
  publisher: 'Khan Hub (Pvt.) Ltd.',

  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },

  manifest: '/manifest.json',

  icons: {
    icon: [
      { url: '/icons/icon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/icon-152x152.png', sizes: '152x152', type: 'image/png' },
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/icons/icon-96x96.png',
  },

  openGraph: {
    type: 'website',
    locale: 'en_PK',
    url: 'https://khanhub.com.pk',
    siteName: 'Khan Hub',
    title: 'Khan Hub - Empowering Lives Through Care',
    description: "Leading Pakistan's healthcare, education, and social welfare initiatives across 16+ specialized departments.",
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: "Khan Hub - Pakistan's Leading Welfare Organization",
      },
    ],
  },

  twitter: {
    card: 'summary_large_image',
    title: 'Khan Hub - Empowering Lives Through Care',
    description: "Leading Pakistan's healthcare, medical education, and social welfare transformation.",
    images: ['/twitter-image.jpg'],
    creator: '@KhanHubPK',
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  alternates: {
    canonical: 'https://khanhub.com.pk',
    languages: {
      'en-PK': 'https://khanhub.com.pk',
    },
  },

  ...(googleVerification || yandexVerification || fbVerification
    ? {
        verification: {
          ...(googleVerification ? { google: googleVerification } : {}),
          ...(yandexVerification ? { yandex: yandexVerification } : {}),
          ...(fbVerification
            ? { other: { 'facebook-domain-verification': fbVerification } }
            : {}),
        },
      }
    : {}),

  category: 'nonprofit',

  other: {
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-title': 'Khan Hub',
    'apple-mobile-web-app-status-bar-style': 'black-translucent',
    'application-name': 'Khan Hub',
    'msapplication-TileColor': '#0B0B0B',
    'msapplication-TileImage': '/icons/icon-144x144.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${sora.variable} ${dmSans.variable} ${jetbrainsMono.variable} ${notoNastaliqUrdu.variable}`}
    >
      <body className="antialiased selection:bg-[#D4A017]/25 selection:text-[#0B0B0B]">
        <AuthProvider>
          <SiteBlockGate>
            <ConditionalShell>
              {children}
            </ConditionalShell>
          </SiteBlockGate>
        </AuthProvider>
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
