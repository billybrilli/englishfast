import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { LanguageProvider, type Lang } from "@/lib/i18n";
import Header from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "EnglishFast",
  description: "All-in-one English learning platform",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  const lang: Lang = store.get("ef_lang")?.value === "id" ? "id" : "en";
  return (
    <html lang={lang}>
      <body>
        <LanguageProvider initial={lang}>
          <Header />
          <main className="container">{children}</main>
        </LanguageProvider>
      </body>
    </html>
  );
}
