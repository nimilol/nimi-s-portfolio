"use client";
import { useState } from "react";
import { removeFiles, saveSettings } from "@/app/admin/actions";
import { SETTINGS } from "@/lib/schema";
import FieldInput from "./FieldInput";

export default function SettingsEditor({ keys, initial }: { keys: string[]; initial: Record<string, unknown> }) {
  const prep = (v: Record<string, unknown>) =>
    Object.fromEntries(keys.map((k) => [k, SETTINGS[k].type === "json" ? JSON.stringify(v[k] ?? {}, null, 2) : v[k]]));
  const [vals, setVals] = useState<Record<string, unknown>>(() => prep(initial));
  const [orig, setOrig] = useState<Record<string, unknown>>(() => prep(initial));
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    for (const k of keys)
      if (SETTINGS[k].type === "json") {
        try { JSON.parse(String(vals[k])); } catch { return setMsg({ text: `"${SETTINGS[k].label}" is not valid JSON. Check quotes and commas.`, err: true }); }
      }
    setBusy(true);
    const res = await saveSettings(vals);
    setBusy(false);
    if (!res.ok) return setMsg({ text: res.error, err: true });
    const old = keys.filter((k) => SETTINGS[k].type === "image" && orig[k] && orig[k] !== vals[k]).map((k) => String(orig[k]));
    if (old.length) await removeFiles(old);
    setOrig(vals);
    setMsg({ text: "Saved. It's live." });
  }

  return (
    <section className="adm-card">
      <h3>Text and settings</h3>
      <div className="adm-grid">
        {keys.map((k) => (
          <FieldInput key={k} id={`set-${k}`} field={SETTINGS[k]} value={vals[k]} folder="site" onChange={(v) => setVals((s) => ({ ...s, [k]: v }))} />
        ))}
      </div>
      <div className="adm-actions">
        <button className="btn btn-solid" type="button" onClick={save} disabled={busy}>
          {busy ? "Saving..." : "Save"}
        </button>
        <span className={`adm-msg${msg?.err ? " err" : ""}`} role="status" aria-live="polite">
          {msg?.text}
        </span>
      </div>
    </section>
  );
}
