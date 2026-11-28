import type { Metadata } from "next";
import Site from "@/components/site/Site";
import { getContent } from "@/lib/content";

// Always read fresh from Supabase, so admin edits show on the next visit with no redeploy.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getContent();
  return {
    title: settings.seo_title || settings.name,
    description: settings.seo_description || settings.bio,
    openGraph: { title: settings.seo_title || settings.name, description: settings.seo_description || settings.bio, type: "website" },
  };
}

export default async function Home() {
  const content = await getContent();
  return <Site c={content} />;
}
