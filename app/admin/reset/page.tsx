"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { recoveryClient } from "@/lib/supabase/recovery";
import "../admin.css";

export default function ResetPage() {
  const [ready, setReady] = useState<"wait" | "yes" | "no">("wait");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);

  useEffect(() => {
    const sb = recoveryClient();
    let done = false;
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      if (session && !done) { done = true; setReady("yes"); }
    });
    sb.auth.getSession().then(({ data }) => {
      if (data.session) { done = true; setReady("yes"); }
      else setTimeout(() => { if (!done) setReady("no"); }, 2500);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 10) return setMsg({ text: "Use at least 10 characters.", err: true });
    if (pw !== pw2) return setMsg({ text: "The two passwords don't match.", err: true });
    const sb = recoveryClient();
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) return setMsg({ text: error.message, err: true });
    await sb.auth.signOut();
    setMsg({ text: "Password saved. Taking you to the login page..." });
    setTimeout(() => window.location.assign(new URL("/admin/login", window.location.origin)), 1200);
  }

  return (
    <div className="adm adm-login">
      <form onSubmit={save} noValidate>
        <h1>
          New password<span>.</span>
        </h1>
        {ready === "wait" && <p className="adm-msg">Checking your reset link...</p>}
        {ready === "no" && (
          <p className="adm-msg err">
            This reset link is missing or expired. Go to <Link href="/admin/login">the login page</Link> and tap &quot;Forgot password&quot; again.
          </p>
        )}
        {ready === "yes" && (
          <>
            <div className="fld">
              <label htmlFor="p1">New password</label>
              <input id="p1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            <div className="fld">
              <label htmlFor="p2">Type it again</label>
              <input id="p2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </div>
            <button className="btn btn-solid" type="submit">
              Save password
            </button>
          </>
        )}
        <p className={`adm-msg${msg?.err ? " err" : ""}`} role="status" aria-live="polite">
          {msg?.text}
        </p>
      </form>
    </div>
  );
}
