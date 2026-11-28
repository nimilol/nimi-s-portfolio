export type Row = { id: string; sort_order: number } & Record<string, unknown>;

export type Settings = {
  name: string; bio: string; pfp_path: string; pfp_alt: string; hero_primary: string; hero_secondary: string;
  seo_title: string; seo_description: string; stats_sample: boolean; stats_note: string;
  talk_intro: string; talk_email: string; talk_subject: string; closing_line: string; closing_em: string;
  popup_seconds: number; popup_text: string; popup_yes: string; popup_no: string; footer: string;
  titles: Record<string, string>; nav_labels: Record<string, string>;
};

export type About = { id: string; body: string };
export type What = { id: string; title: string; body: string };
export type Stat = { id: string; label: string; value: number; suffix: string };
export type Thread = { id: string; topic: string; takeaway: string; link: string; button: string };
export type Motion = { id: string; title: string; image_path: string | null; video_path: string | null; link: string };
export type Video = { id: string; title: string; length: string; image_path: string | null; video_path: string | null; link: string };
export type Build = { id: string; kind: string; title: string; body: string; image_path: string | null; link: string; button: string };
export type Post = { id: string; project_id: string; title: string; url: string };
export type Project = { id: string; name: string; logo_path: string | null; posts: Post[] };
export type NowItem = { id: string; title: string; status: string };
export type Contact = { id: string; label: string; value: string; href: string };

export type Content = {
  settings: Settings;
  about: About[]; what: What[]; stats: Stat[]; threads: Thread[]; motion: Motion[]; videos: Video[];
  builds: Build[]; projects: Project[]; now: NowItem[]; contacts: Contact[];
  error?: string;
};
