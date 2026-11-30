import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { business } from "@content/business";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    template: `%s | ${business.tradeName}`,
    default: business.tradeName,
  },
};

// Mismo valor que --color-primary en globals.css (aquí no se pueden leer tokens CSS).
export const viewport: Viewport = {
  themeColor: "#0A3871",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // es-CO: el navegador y los lectores de pantalla usan español de Colombia.
    <html lang="es-CO" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-primary focus:shadow-lg"
        >
          Saltar al contenido
        </a>
        <AnnouncementBar />
        <Header />
        {children}
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}
