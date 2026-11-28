"use client";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { mediaUrl } from "@/lib/supabase/env";
import type { Field } from "@/lib/schema";

const BUCKET = { image: "images", video: "videos", logo: "logos" } as const;
const ACCEPT = { image: "image/jpeg,image/png,image/webp,image/gif,image/avif", video: "video/mp4,video/webm,video/quicktime", logo: "image/png,image/webp,image/jpeg,image/gif,image/avif" };
const LIMIT_MB = { image: 10, video: 50, logo: 5 };

export default function FieldInput({ field, value, onChange, id, folder }: { field: Field; value: unknown; onChange: (v: unknown) => void; id: string; folder: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const t = field.type;

  if (t === "bool")
    return (
      <div className="fld check">
        <input id={id} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        <label htmlFor={id}>{field.label}</label>
      </div>
    );

  if (t === "image" || t === "video" || t === "logo") {
    const path = (value as string) || "";
    async function upload(file: File) {
      const kind = t as "image" | "video" | "logo";
      setErr("");
      if (file.size > LIMIT_MB[kind] * 1024 * 1024) return setErr(`That file is over ${LIMIT_MB[kind]} MB.`);
      setBusy(true);
      const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const key = `${folder}/${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient().storage.from(BUCKET[kind]).upload(key, file, { contentType: file.type, cacheControl: "31536000" });
      setBusy(false);
      if (error) return setErr(error.message);
      onChange(`${BUCKET[kind]}/${key}`);
    }
    return (
      <div className="fld">
        <span className="lbl" style={{ fontSize: 14, fontWeight: 600, color: "var(--ink-soft)" }}>{field.label}</span>
        <div className={`adm-media${t === "logo" ? " logo" : ""}`}>
          {path && (t === "video" ? <video src={mediaUrl(path)} muted playsInline /> : <img src={mediaUrl(path)} alt="" />)}
          <input
            ref={fileRef}
            id={id}
            type="file"
            accept={ACCEPT[t]}
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
              e.target.value = "";
            }}
          />
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? "Uploading..." : path ? "Replace" : "Upload"}
          </button>
          {path && (
            <button type="button" className="btn btn-sm btn-danger" onClick={() => onChange("")} disabled={busy}>
              Remove
            </button>
          )}
        </div>
        {err && <span className="adm-msg err">{err}</span>}
        <span className="adm-hint">Up to {LIMIT_MB[t]} MB. Click Save after uploading.</span>
      </div>
    );
  }

  const common = { id, value: value == null ? "" : String(value) };
  return (
    <div className="fld">
      <label htmlFor={id}>{field.label}</label>
      {t === "textarea" || t === "json" ? (
        <textarea {...common} className={t === "json" ? "json" : undefined} onChange={(e) => onChange(e.target.value)} spellCheck={t !== "json"} />
      ) : (
        <input {...common} type={t === "number" ? "number" : t === "url" ? "url" : "text"} inputMode={t === "number" ? "decimal" : undefined} onChange={(e) => onChange(e.target.value)} />
      )}
      {field.hint && <span className="adm-hint">{field.hint}</span>}
    </div>
  );
}
