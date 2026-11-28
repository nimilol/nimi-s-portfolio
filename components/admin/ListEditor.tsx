"use client";
import { useState } from "react";
import { deleteRow, removeFiles, reorder, saveRow } from "@/app/admin/actions";
import { TABLES, type TableName } from "@/lib/schema";
import type { Row } from "@/lib/types";
import FieldInput from "./FieldInput";

type Item = Row & { _key: string; _orig: Record<string, unknown>; _msg?: { text: string; err?: boolean }; _busy?: boolean };

const MEDIA = new Set(["image", "video", "logo"]);
let seq = 0;
const blank = (table: TableName, extra: Record<string, unknown> = {}): Item => {
  const r: Record<string, unknown> = { id: "", sort_order: 0, ...extra };
  for (const f of TABLES[table]) r[f.name] = f.type === "number" ? 0 : f.name === "button" ? (table === "builds" ? "View project" : "Read") : "";
  return { ...(r as Row), _key: `new-${++seq}`, _orig: {} };
};
const wrap = (rows: Row[]): Item[] => rows.map((r) => ({ ...r, _key: r.id, _orig: { ...r } }));

function useList(table: TableName, initial: Row[], extra?: Record<string, unknown>) {
  const [items, setItems] = useState<Item[]>(() => wrap(initial));
  const patch = (key: string, p: Partial<Item>) => setItems((list) => list.map((it) => (it._key === key ? { ...it, ...p } : it)));

  async function save(it: Item) {
    patch(it._key, { _busy: true, _msg: undefined });
    const row: Record<string, unknown> = { id: it.id || undefined, ...extra };
    for (const f of TABLES[table]) row[f.name] = it[f.name];
    const res = await saveRow(table, row);
    if (!res.ok) return patch(it._key, { _busy: false, _msg: { text: res.error, err: true } });
    const old = TABLES[table].filter((f) => MEDIA.has(f.type) && it._orig[f.name] && it._orig[f.name] !== it[f.name]).map((f) => String(it._orig[f.name]));
    if (old.length) await removeFiles(old);
    patch(it._key, { id: res.id!, _busy: false, _orig: { ...it, id: res.id }, _msg: { text: "Saved. It's live." } });
  }
  async function remove(it: Item) {
    if (!confirm("Delete this item? This can't be undone.")) return;
    if (it.id) {
      patch(it._key, { _busy: true });
      const res = await deleteRow(table, it.id);
      if (!res.ok) return patch(it._key, { _busy: false, _msg: { text: res.error, err: true } });
    } else {
      // never saved: clean up any file uploaded for it
      const paths = TABLES[table].filter((f) => MEDIA.has(f.type) && it[f.name]).map((f) => String(it[f.name]));
      if (paths.length) await removeFiles(paths);
    }
    setItems((list) => list.filter((x) => x._key !== it._key));
  }
  async function move(it: Item, dir: -1 | 1) {
    const i = items.findIndex((x) => x._key === it._key), j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
    const ids = next.filter((x) => x.id).map((x) => x.id);
    const res = await reorder(table, ids);
    if (!res.ok) patch(it._key, { _msg: { text: res.error, err: true } });
  }
  const add = () => setItems((l) => [...l, blank(table, extra)]);
  return { items, patch, save, remove, move, add };
}

function ItemCard({ table, it, index, count, api, folder, children }: {
  table: TableName; it: Item; index: number; count: number; folder: string;
  api: ReturnType<typeof useList>; children?: React.ReactNode;
}) {
  const dirty = !it.id || TABLES[table].some((f) => String(it[f.name] ?? "") !== String(it._orig[f.name] ?? ""));
  return (
    <div className={table === "project_posts" ? "adm-post" : "adm-card"} data-item={it.id || "new"}>
      {table !== "project_posts" && (
        <div className="adm-row-head">
          <strong>{it.id ? `#${index + 1}` : "New, not saved yet"}</strong>
          <button type="button" className="btn btn-sm" onClick={() => api.move(it, -1)} disabled={index === 0 || !it.id} aria-label="Move up">↑</button>
          <button type="button" className="btn btn-sm" onClick={() => api.move(it, 1)} disabled={index === count - 1 || !it.id} aria-label="Move down">↓</button>
        </div>
      )}
      <div className="adm-grid" style={table === "project_posts" ? { display: "contents" } : undefined}>
        {TABLES[table].map((f) => (
          <FieldInput key={f.name} id={`${it._key}-${f.name}`} field={f} value={it[f.name]} folder={folder} onChange={(v) => api.patch(it._key, { [f.name]: v } as Partial<Item>)} />
        ))}
      </div>
      <div className="adm-actions">
        <button type="button" className="btn btn-solid btn-sm" onClick={() => api.save(it)} disabled={it._busy || !dirty}>
          {it._busy ? "Saving..." : dirty ? "Save" : "Saved"}
        </button>
        {table === "project_posts" && (
          <>
            <button type="button" className="btn btn-sm" onClick={() => api.move(it, -1)} disabled={index === 0 || !it.id} aria-label="Move post up">↑</button>
            <button type="button" className="btn btn-sm" onClick={() => api.move(it, 1)} disabled={index === count - 1 || !it.id} aria-label="Move post down">↓</button>
          </>
        )}
        <button type="button" className="btn btn-sm btn-danger" onClick={() => api.remove(it)} disabled={it._busy}>Delete</button>
        {it._msg && <span className={`adm-msg${it._msg.err ? " err" : ""}`} role="status">{it._msg.text}</span>}
      </div>
      {children}
    </div>
  );
}

function Posts({ projectId, initial }: { projectId: string; initial: Row[] }) {
  const api = useList("project_posts", initial, { project_id: projectId });
  return (
    <div className="adm-posts">
      <h4>Post links ({api.items.length}). One post: the logo opens it. Several: the logo opens a list.</h4>
      {api.items.map((it, i) => (
        <ItemCard key={it._key} table="project_posts" it={it} index={i} count={api.items.length} api={api} folder="posts" />
      ))}
      <button type="button" className="btn btn-sm" onClick={api.add}>+ Add post link</button>
    </div>
  );
}

export default function ListEditor({ table, initial, posts }: { table: TableName; initial: Row[]; posts: Row[] }) {
  const api = useList(table, initial);
  return (
    <section>
      {api.items.map((it, i) => (
        <ItemCard key={it._key} table={table} it={it} index={i} count={api.items.length} api={api} folder={table}>
          {table === "projects" &&
            (it.id ? <Posts projectId={it.id} initial={posts.filter((p) => p.project_id === it.id)} /> : <p className="adm-hint" style={{ marginTop: 10 }}>Save the project first, then add its post links.</p>)}
        </ItemCard>
      ))}
      <button type="button" className="btn btn-line" onClick={api.add}>+ Add item</button>
    </section>
  );
}
