import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import "./site.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--f-display", weight: ["500", "700", "800"] });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--f-body", weight: ["400", "500", "600"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--f-mono", weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Nimi",
  description: "Nimi writes about and builds with AI, tech and crypto.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f1e5d0",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `if(location.pathname==="/"&&(/type=recovery/.test(location.hash)||/[?&]code=/.test(location.search)))location.replace("/admin/reset"+location.search+location.hash);if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&!location.pathname.startsWith("/admin"))document.documentElement.classList.add("js");`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
