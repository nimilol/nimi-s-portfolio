"use server";
// Every admin write goes through here. Each action checks the admin again on the server,
// only touches tables/fields listed in lib/schema.ts, and Supabase RLS checks a third time.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, requireAdmin } from "@/lib/supabase/server";
import { SETTINGS, TABLES, type TableName } from "@/lib/schema";

type Result = { ok: true; id?: string } | { ok: false; error: string };

function fail(e: unknown): Result {
  return { ok: false, error: e instanceof Error ? e.message : String(e) };
}
function checkTable(t: string): TableName {
  if (!(t in TABLES)) throw new Error("Unknown table");
  return t as TableName;
}
const MEDIA = new Set(["image", "video", "logo"]);
const BUCKETS = new Set(["images", "videos", "logos"]);

function clean(table: TableName, row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of TABLES[table]) {
    if (!(f.name in row)) continue;
    const v = row[f.name];
    if (f.type === "number") out[f.name] = Number(v) || 0;
    else if (MEDIA.has(f.type)) out[f.name] = v ? String(v) : null;
    else out[f.name] = v == null ? "" : String(v).slice(0, 5000);
  }
  return out;
}
function refresh() {
  revalidatePath("/");
}

export async function saveRow(table: string, row: Record<string, unknown>): Promise<Result> {
  try {
    const t = checkTable(table);
    const sb = await requireAdmin();
    const data = clean(t, row);
    if (t === "project_posts") {
      if (!row.project_id) throw new Error("Missing project");
      data.project_id = String(row.project_id);
    }
    if (row.id) {
      const { error } = await sb.from(t).update(data).eq("id", String(row.id));
      if (error) throw error;
      refresh();
      return { ok: true, id: String(row.id) };
    }
    let q = sb.from(t).select("sort_order").order("sort_order", { ascending: false }).limit(1);
    if (t === "project_posts") q = q.eq("project_id", String(row.project_id));
    const { data: last } = await q;
    data.sort_order = ((last?.[0]?.sort_order as number | undefined) ?? -1) + 1;
    const { data: ins, error } = await sb.from(t).insert(data).select("id").single();
    if (error) throw error;
    refresh();
    return { ok: true, id: ins.id as string };
  } catch (e) {
    return fail(e);
  }
}

/** Deletes a row and the uploaded files it points to. */
export async function deleteRow(table: string, id: string): Promise<Result> {
  try {
    const t = checkTable(table);
    const sb = await requireAdmin();
    const mediaFields = TABLES[t].filter((f) => MEDIA.has(f.type)).map((f) => f.name);
    let paths: string[] = [];
    if (mediaFields.length) {
      const { data } = await sb.from(t).select(mediaFields.join(",")).eq("id", id).maybeSingle();
      paths = mediaFields.map((f) => (data as Record<string, string | null> | null)?.[f]).filter((p): p is string => !!p);
    }
    const { error } = await sb.from(t).delete().eq("id", id);
    if (error) throw error;
    await removeFiles(paths);
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Saves a new order: ids in the order they should appear. */
export async function reorder(table: string, ids: string[]): Promise<Result> {
  try {
    const t = checkTable(table);
    const sb = await requireAdmin();
    const results = await Promise.all(ids.map((id, i) => sb.from(t).update({ sort_order: i }).eq("id", id)));
    const err = results.find((r) => r.error)?.error;
    if (err) throw err;
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function saveSettings(values: Record<string, unknown>): Promise<Result> {
  try {
    const sb = await requireAdmin();
    const rows = Object.entries(values)
      .filter(([k]) => k in SETTINGS)
      .map(([key, v]) => {
        const f = SETTINGS[key];
        let value: unknown = v;
        if (f.type === "number") value = Number(v) || 0;
        else if (f.type === "bool") value = v === true || v === "true";
        else if (f.type === "json") value = typeof v === "string" ? JSON.parse(v) : v;
        else if (f.type === "image") value = v ? String(v) : "";
        else value = v == null ? "" : String(v).slice(0, 5000);
        return { key, value, updated_at: new Date().toISOString() };
      });
    const { error } = await sb.from("settings").upsert(rows, { onConflict: "key" });
    if (error) throw error;
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Removes uploaded files ("bucket/key" paths). Local /public paths are ignored. */
export async function removeFiles(paths: string[]): Promise<Result> {
  try {
    const sb = await requireAdmin();
    const byBucket = new Map<string, string[]>();
    for (const p of paths) {
      const [bucket, ...rest] = p.split("/");
      if (!BUCKETS.has(bucket) || !rest.length || p === "images/site/pfp.jpg") continue;
      byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), rest.join("/")]);
    }
    for (const [bucket, keys] of byBucket) {
      const { error } = await sb.storage.from(bucket).remove(keys);
      if (error) throw error;
    }
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/admin/login");
}
