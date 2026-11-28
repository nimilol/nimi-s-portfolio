import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "../actions";
import Tabs from "@/components/admin/Tabs";
import "../admin.css";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function DashLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="adm">
      <header className="adm-top">
        <Link className="adm-brand" href="/admin">
          Nimi<span>.</span> admin
        </Link>
        <a className="btn btn-sm" href="/" target="_blank" rel="noopener">
          View site
        </a>
        <form action={signOut}>
          <button className="btn btn-sm" type="submit">
            Log out
          </button>
        </form>
      </header>
      <Tabs />
      <main className="adm-main">{children}</main>
    </div>
  );
}
