"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useT } from "@/lib/i18n";

export default function Header() {
  const { lang, setLang, t } = useT();
  const pathname = usePathname();
  const router = useRouter();
  const loggedOutPage = pathname === "/login";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="header">
      <Link href="/dashboard" className="brand">
        {t("app.name")}
      </Link>
      <div className="header-right">
        {!loggedOutPage && (
          <button className="link-button" onClick={logout}>
            {t("nav.logout")}
          </button>
        )}
        <div className="lang-switch" role="group" aria-label={t("nav.language")}>
          <button className={lang === "en" ? "active" : ""} onClick={() => setLang("en")} aria-pressed={lang === "en"}>
            EN
          </button>
          <button className={lang === "id" ? "active" : ""} onClick={() => setLang("id")} aria-pressed={lang === "id"}>
            ID
          </button>
        </div>
      </div>
    </header>
  );
}
