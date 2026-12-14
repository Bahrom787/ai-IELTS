import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/fraunces";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: { default: "AI IELTS — подготовка к IELTS с ИИ", template: "%s · AI IELTS" },
  description:
    "Самостоятельная подготовка к IELTS Academic и General Training: Listening, Reading, Writing и Speaking с ИИ-проверкой, пробные экзамены и персональный план.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
