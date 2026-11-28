"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TABS } from "@/lib/schema";

export default function Tabs() {
  const path = usePathname();
  return (
    <nav className="adm-tabs" aria-label="Site sections">
      {TABS.map((t) => (
        <Link key={t.slug} href={`/admin/${t.slug}`} aria-current={path === `/admin/${t.slug}` ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
