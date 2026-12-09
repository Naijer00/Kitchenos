import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { ServiceWorker } from "@/components/service-worker";

export const metadata: Metadata = {
  title: "KitchenOS",
  description: "Personal kitchen & household management",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#6b8f71",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('kos-theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`,
          }}
        />
        <ServiceWorker />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
