"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";

interface Props {
  name: string;
  level: number | null;
  label: string | null;
  cefr: string | null;
  units: { unit: number; theme: string; lessons: string[] }[];
}

export default function DashboardView({ name, level, label, units }: Props) {
  const { t } = useT();

  if (!level) {
    return (
      <div className="card">
        <h1>{t("dashboard.title")}</h1>
        <p className="muted">{t("dashboard.noLevel")}</p>
        <Link href="/placement" className="btn block center">{t("dashboard.takeTest")}</Link>
      </div>
    );
  }

  return (
    <div className="card">
      <h1>{t("dashboard.title")}{name ? `, ${name}` : ""}</h1>
      <div className="muted">{t("dashboard.level")}</div>
      <div className="level-big">{label}</div>

      <h2 style={{ marginTop: 24 }}>{t("dashboard.roadmap")}</h2>
      <div className="roadmap">
        {Array.from({ length: 16 }, (_, i) => i + 1).map((n) => (
          <div key={n} className={n < level ? "done" : n === level ? "now" : ""} title={n === level ? t("dashboard.here") : undefined}>
            {n}
          </div>
        ))}
      </div>

      <h2 style={{ marginTop: 24 }}>{t("dashboard.units")}</h2>
      <ul className="unit-list">
        {units.map((u) => (
          <li key={u.unit}>
            <strong>{t("dashboard.unit", { n: u.unit })}</strong>: {u.theme}
            <div className="muted">{u.lessons.join(" · ")}</div>
          </li>
        ))}
      </ul>
      <p className="hint">{t("dashboard.soon")}</p>
    </div>
  );
}
