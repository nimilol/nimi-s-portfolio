"use client";
import { useState } from "react";
import { createClient as createSsrClient } from "@/lib/supabase/browser";
import { recoveryClient } from "@/lib/supabase/recovery";
import "../admin.css";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = createSsrClient();
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) {
      setBusy(false);
      setMsg({ text: "That email and password don't match an admin account.", err: true });
      return;
    }
    // proxy.ts decides: the admin goes to the dashboard, anyone else is signed out and stays here.
    const res = await fetch("/admin/hero", { redirect: "manual", cache: "no-store" });
    if (res.type === "opaqueredirect" || res.status >= 300) {
      await sb.auth.signOut();
      setBusy(false);
      setMsg({ text: "This account is not allowed into the admin.", err: true });
      return;
    }
    window.location.assign(new URL("/admin", window.location.origin));
  }

  async function forgot() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMsg({ text: "Type your email above first, then tap 'Forgot password'.", err: true });
      return;
    }
    setBusy(true);
    await recoveryClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/admin/reset` });
    setBusy(false);
    setMsg({ text: "If that is the admin email, a reset link is on its way. Open it on any device." });
  }

  return (
    <div className="adm adm-login">
      <form onSubmit={login} noValidate>
        <h1>
          Admin<span>.</span>
        </h1>
        <div className="fld">
          <label htmlFor="em">Email</label>
          <input id="em" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="fld">
          <label htmlFor="pw">Password</label>
          <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button className="btn btn-solid" type="submit" disabled={busy}>
          {busy ? "Checking..." : "Log in"}
        </button>
        <button className="adm-link" type="button" onClick={forgot} disabled={busy}>
          Forgot password
        </button>
        <p className={`adm-msg${msg?.err ? " err" : ""}`} role="status" aria-live="polite">
          {msg?.text}
        </p>
      </form>
    </div>
  );
}
