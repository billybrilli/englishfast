import { createClient } from "@/lib/supabase/server";
import { getLevel } from "@/lib/curriculum";
import { cefrFromLevel, levelLabel } from "@/lib/scoring";
import DashboardView from "./view";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, current_level")
    .eq("id", user!.id)
    .single();

  const level: number | null = profile?.current_level ?? null;
  const data = level ? getLevel(level) : null;

  return (
    <DashboardView
      name={profile?.display_name ?? ""}
      level={level}
      label={level ? levelLabel(level) : null}
      cefr={level ? cefrFromLevel(level) : null}
      units={data ? data.units.map((u) => ({ unit: u.unit, theme: u.theme, lessons: u.lessons.map((l) => l.title) })) : []}
    />
  );
}
