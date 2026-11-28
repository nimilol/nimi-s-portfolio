// One place that describes every editable table, its fields and the admin tabs.
// The admin UI and the server actions both read this, so nothing outside it can be written.

export type FieldType = "text" | "textarea" | "number" | "url" | "image" | "video" | "logo" | "bool" | "json";

export type Field = { name: string; label: string; type: FieldType; hint?: string };

export const TABLES = {
  about_paragraphs: [{ name: "body", label: "Paragraph", type: "textarea" }],
  what_items: [
    { name: "title", label: "Title", type: "text" },
    { name: "body", label: "Line", type: "textarea" },
  ],
  stats: [
    { name: "label", label: "Label", type: "text" },
    { name: "value", label: "Number", type: "number" },
    { name: "suffix", label: "Suffix", type: "text", hint: "Leave empty, or %, k, M" },
  ],
  threads: [
    { name: "topic", label: "Topic", type: "text" },
    { name: "takeaway", label: "Takeaway", type: "textarea" },
    { name: "link", label: "Post link", type: "url" },
    { name: "button", label: "Button text", type: "text" },
  ],
  motion_items: [
    { name: "title", label: "Title", type: "text" },
    { name: "image_path", label: "Image (16:9)", type: "image" },
    { name: "video_path", label: "Video (plays in the ring muted, with sound when opened)", type: "video" },
    { name: "link", label: "Or a video link (optional)", type: "url", hint: "YouTube and Vimeo links play on the site. Other links open in a new tab." },
  ],
  videos: [
    { name: "title", label: "Title", type: "text" },
    { name: "length", label: "Length", type: "text", hint: "e.g. 02:45" },
    { name: "image_path", label: "Thumbnail (16:9)", type: "image" },
    { name: "video_path", label: "Video file (plays on the site, up to 50 MB)", type: "video" },
    { name: "link", label: "Or a video link", type: "url", hint: "YouTube and Vimeo links play on the site. Other links (like X) open in a new tab." },
  ],
  builds: [
    { name: "kind", label: "Kind", type: "text", hint: "website, agent, tool, project..." },
    { name: "title", label: "Title", type: "text" },
    { name: "body", label: "Description", type: "textarea" },
    { name: "image_path", label: "Image (16:9)", type: "image" },
    { name: "link", label: "Link", type: "url" },
    { name: "button", label: "Button text", type: "text" },
  ],
  projects: [
    { name: "name", label: "Project name", type: "text" },
    { name: "logo_path", label: "Logo", type: "logo" },
  ],
  project_posts: [
    { name: "title", label: "Post title", type: "text" },
    { name: "url", label: "Post link", type: "url" },
  ],
  now_items: [
    { name: "title", label: "Title", type: "text" },
    { name: "status", label: "Status", type: "text" },
  ],
  contact_links: [
    { name: "label", label: "Label", type: "text", hint: "Use \"X\" for your X account: the nav icon links to it" },
    { name: "value", label: "Shown as", type: "text" },
    { name: "href", label: "Link", type: "url" },
  ],
} satisfies Record<string, Field[]>;

export type TableName = keyof typeof TABLES;

export const SETTINGS: Record<string, Field> = {
  name: { name: "name", label: "Name", type: "text" },
  bio: { name: "bio", label: "Short bio", type: "textarea" },
  pfp_path: { name: "pfp_path", label: "Profile picture", type: "image" },
  pfp_alt: { name: "pfp_alt", label: "Picture description (for screen readers)", type: "text" },
  hero_primary: { name: "hero_primary", label: "Main button", type: "text" },
  hero_secondary: { name: "hero_secondary", label: "Second button", type: "text" },
  seo_title: { name: "seo_title", label: "Browser tab title", type: "text" },
  seo_description: { name: "seo_description", label: "Search description", type: "textarea" },
  stats_sample: { name: "stats_sample", label: "These are sample numbers (shows a note)", type: "bool" },
  stats_note: { name: "stats_note", label: "Sample note", type: "text" },
  talk_intro: { name: "talk_intro", label: "Intro line", type: "textarea" },
  talk_email: { name: "talk_email", label: "Email the form sends to", type: "text" },
  talk_subject: { name: "talk_subject", label: "Email subject", type: "text" },
  closing_line: { name: "closing_line", label: "Closing line", type: "text" },
  closing_em: { name: "closing_em", label: "Closing line (terracotta part)", type: "text" },
  popup_seconds: { name: "popup_seconds", label: "Popup after (seconds of viewing)", type: "number" },
  popup_text: { name: "popup_text", label: "Popup text ({minutes} is filled in)", type: "textarea" },
  popup_yes: { name: "popup_yes", label: "Popup main button", type: "text" },
  popup_no: { name: "popup_no", label: "Popup close button", type: "text" },
  footer: { name: "footer", label: "Footer", type: "text" },
  titles: { name: "titles", label: "Section headings", type: "json" },
  nav_labels: { name: "nav_labels", label: "Nav labels", type: "json" },
};

export const SECTION_IDS = ["about", "what", "stats", "threads", "motion", "videos", "builds", "projects", "now", "talk"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export type Tab = {
  slug: string;
  label: string;
  settings?: string[];
  table?: TableName;
  section?: SectionId;
};

export const TABS: Tab[] = [
  { slug: "hero", label: "Hero & Bio", settings: ["name", "bio", "pfp_path", "pfp_alt", "hero_primary", "hero_secondary", "seo_title", "seo_description"] },
  { slug: "about", label: "About", table: "about_paragraphs", section: "about" },
  { slug: "what", label: "What I Do", table: "what_items", section: "what" },
  { slug: "stats", label: "Stats", table: "stats", settings: ["stats_sample", "stats_note"], section: "stats" },
  { slug: "threads", label: "Threads", table: "threads", section: "threads" },
  { slug: "motion", label: "Motion Design", table: "motion_items", section: "motion" },
  { slug: "videos", label: "Video Content", table: "videos", section: "videos" },
  { slug: "builds", label: "Builds", table: "builds", section: "builds" },
  { slug: "collaborations", label: "Collaborations", table: "projects", section: "projects" },
  { slug: "now", label: "What I'm Working On", table: "now_items", section: "now" },
  { slug: "talk", label: "Let's Talk", table: "contact_links", settings: ["talk_intro", "talk_email", "talk_subject", "closing_line", "closing_em"], section: "talk" },
  { slug: "site", label: "Site", settings: ["titles", "nav_labels", "popup_seconds", "popup_text", "popup_yes", "popup_no", "footer"] },
];

export const DEFAULT_TITLES: Record<SectionId, string> = {
  about: "About", what: "What I Do", stats: "My Stats", threads: "Threads", motion: "Motion Design I Create",
  videos: "Video Content I Create", builds: "Builds", projects: "Projects I've Worked With", now: "What I'm Working On", talk: "Let's Talk",
};
export const DEFAULT_NAV: Record<SectionId, string> = {
  about: "About", what: "What I Do", stats: "Stats", threads: "Threads", motion: "Motion",
  videos: "Video", builds: "Builds", projects: "Collaborations", now: "What I'm Working On", talk: "Let's Talk",
};
