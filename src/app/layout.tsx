import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { ThemeChromeSync } from "@/components/theme-chrome-sync";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { getThemeChromeScript } from "@/lib/theme-chrome";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DV Finance",
  description:
    "Suas finanças pessoais, com registro automático das compras via Apple Pay.",
  // O Safari do iOS não transforma valores em links de telefone.
  formatDetection: {
    telephone: false,
  },
  // Nome na tela de início do iPhone. Não usamos `appleWebApp`: ele sempre
  // renderiza a `apple-mobile-web-app-status-bar-style`, que aqui segue o tema
  // escolhido em Ajustes e fica a cargo do `applyThemeChrome`.
  other: {
    "apple-mobile-web-app-title": "DV Finance",
  },
};

export const viewport: Viewport = {
  // Ocupa a tela inteira do iPhone; as safe areas ficam por conta do CSS.
  viewportFit: "cover",
  // Sem `themeColor`: a `theme-color` segue o tema escolhido em Ajustes, não só
  // o do sistema, e fica a cargo do `applyThemeChrome`.
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // O next-themes troca a classe do <html> antes da hidratação.
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/* Cria a `theme-color` e a barra de status do iOS antes da primeira pintura. */}
        <script dangerouslySetInnerHTML={{ __html: getThemeChromeScript() }} />
        <ThemeProvider>
          <ThemeChromeSync />
          {children}
          {/* No topo: embaixo ficam a barra inferior e o teclado. */}
          <Toaster
            position="top-center"
            offset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
            mobileOffset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
          />
        </ThemeProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
