import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/server";
import { toSettings } from "@/lib/content";
import { TABS } from "@/lib/schema";
import type { Row } from "@/lib/types";
import SettingsEditor from "@/components/admin/SettingsEditor";
import ListEditor from "@/components/admin/ListEditor";

export const dynamic = "force-dynamic";

export default async function TabPage({ params }: { params: Promise<{ tab: string }> }) {
  const { tab: slug } = await params;
  const tab = TABS.find((t) => t.slug === slug);
  if (!tab) notFound();
  const sb = await requireAdmin();

  const { data: settingRows } = await sb.from("settings").select("key, value");
  const settings = toSettings(settingRows) as unknown as Record<string, unknown>;
  let rows: Row[] = [];
  let posts: Row[] = [];
  if (tab.table) {
    const { data } = await sb.from(tab.table).select("*").order("sort_order").order("created_at");
    rows = (data ?? []) as Row[];
    if (tab.table === "projects") {
      const { data: p } = await sb.from("project_posts").select("*").order("sort_order").order("created_at");
      posts = (p ?? []) as Row[];
    }
  }

  return (
    <>
      <h1 className="adm-h">{tab.label}</h1>
      <p className="adm-sub">Changes show on the live site as soon as you save. No redeploy needed.</p>
      {tab.settings && <SettingsEditor keys={tab.settings} initial={Object.fromEntries(tab.settings.map((k) => [k, settings[k]]))} />}
      {tab.table && <ListEditor key={tab.table} table={tab.table} initial={rows} posts={posts} />}
    </>
  );
}
