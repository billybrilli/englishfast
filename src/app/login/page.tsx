"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useT } from "@/lib/i18n";

function LoginInner() {
  const { t } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") && params.get("next")!.startsWith("/") ? params.get("next")! : "/dashboard";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, json };
  }

  async function submitForm(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (mode === "signup" && password.length < 8) return setError(t("login.error.short"));
    setBusy(true);
    try {
      if (mode === "signup") {
        const r = await post("/api/auth/signup", { name, email, password });
        if (!r.ok) return setError(r.json?.error === "short_password" ? t("login.error.short") : t("login.error.generic") + (r.json?.message ? ` (${r.json.message})` : ""));
        router.push(next);
        router.refresh();
        return;
      }
      const r = await post("/api/auth/login", { email, password });
      if (!r.ok) return setError(r.status === 401 ? t("login.error.invalid") : t("login.error.generic"));
      router.push(next);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h1>{t("login.title")}</h1>
      <p className="muted">{t("login.subtitle")}</p>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); setError(null); }}>
          {t("login.signin")}
        </button>
        <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(null); }}>
          {t("login.signup")}
        </button>
      </div>
      <form onSubmit={submitForm}>
        {mode === "signup" && (
          <>
            <label htmlFor="name">{t("login.name")}</label>
            <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </>
        )}
        <label htmlFor="email">{t("login.email")}</label>
        <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        <label htmlFor="password">{t("login.password")}</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          minLength={mode === "signup" ? 8 : undefined}
          required
        />
        {mode === "signup" && <div className="hint">{t("login.passwordHint")}</div>}
        {error && <div className="error" role="alert">{error}</div>}
        {info && <div className="success" role="status">{info}</div>}
        <button className="btn block" disabled={busy}>
          {busy ? t("login.working") : mode === "signup" ? t("login.submitSignup") : t("login.submitSignin")}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
