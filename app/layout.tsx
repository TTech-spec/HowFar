import type { Metadata, Viewport } from "next";
import { PwaSetup } from "@/components/install-app";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Providers } from "@/components/providers";
import { CallHost } from "@/components/room/call-host";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Zora · Meet, simply", template: "%s · Zora" },
  description: "Bring your video meetings, your calendar and your payments together, so clients can book you, pay you and show up on time.",
  applicationName: "Zora",
  appleWebApp: { capable: true, title: "Zora", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f3fa" },
    { media: "(prefers-color-scheme: dark)", color: "#15141c" },
  ],
};

// Sets the theme class before paint so there is no light/dark flash.
const themeScript = `try{var t=localStorage.getItem('hf-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh font-sans">
        <Providers><PwaSetup />
        {children}<CallHost /></Providers>
      </body>
    </html>
  );
}
