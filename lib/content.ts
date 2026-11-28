import "server-only";
import { cache } from "react";
import { createPublicClient } from "./supabase/public";
import { DEFAULT_NAV, DEFAULT_TITLES } from "./schema";
import type { Content, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  name: "Nimi", bio: "", pfp_path: "/pfp.jpg", pfp_alt: "Portrait of Nimi", hero_primary: "Work with me", hero_secondary: "See my work",
  seo_title: "Nimi", seo_description: "", stats_sample: false, stats_note: "",
  talk_intro: "", talk_email: "", talk_subject: "Message from your portfolio", closing_line: "", closing_em: "",
  popup_seconds: 180, popup_text: "You've been scrolling Nimi's work for {minutes} minutes now. Like what you see? Let's talk.",
  popup_yes: "Let's talk", popup_no: "Close", footer: "",
  titles: DEFAULT_TITLES, nav_labels: DEFAULT_NAV,
};

export function toSettings(rows: { key: string; value: unknown }[] | null | undefined): Settings {
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows ?? []) {
    if (!(r.key in DEFAULT_SETTINGS) || r.value === null || r.value === undefined) continue;
    const def = (DEFAULT_SETTINGS as Record<string, unknown>)[r.key];
    if (typeof def === "object") s[r.key] = { ...(def as object), ...(typeof r.value === "object" ? (r.value as object) : {}) };
    else if (typeof def === typeof r.value) s[r.key] = r.value;
    else if (typeof def === "number") s[r.key] = Number(r.value) || def;
    else if (typeof def === "boolean") s[r.key] = r.value === "true" || r.value === true;
    else s[r.key] = String(r.value);
  }
  return s as Settings;
}

const LISTS = ["about_paragraphs", "what_items", "stats", "threads", "motion_items", "videos", "builds", "projects", "project_posts", "now_items", "contact_links"] as const;

export const getContent = cache(async function getContent(): Promise<Content> {
  const sb = createPublicClient();
  const [settings, ...lists] = await Promise.all([
    sb.from("settings").select("key, value"),
    ...LISTS.map((t) => sb.from(t).select("*").order("sort_order").order("created_at")),
  ]);
  const err = [settings, ...lists].find((r) => r.error)?.error;
  const d = Object.fromEntries(LISTS.map((t, i) => [t, (lists[i].data ?? []) as never[]])) as Record<(typeof LISTS)[number], never[]>;
  const posts = d.project_posts as Content["projects"][number]["posts"];
  return {
    settings: toSettings(settings.data),
    about: d.about_paragraphs,
    what: d.what_items,
    stats: (d.stats as Content["stats"]).map((s) => ({ ...s, value: Number(s.value) })),
    threads: d.threads,
    motion: d.motion_items,
    videos: d.videos,
    builds: d.builds,
    projects: (d.projects as Omit<Content["projects"][number], "posts">[]).map((p) => ({ ...p, posts: posts.filter((x) => x.project_id === p.id) })),
    now: d.now_items,
    contacts: d.contact_links,
    error: err?.message,
  };
});
