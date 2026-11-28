import { mediaUrl } from "@/lib/supabase/env";
import { SECTION_IDS, type SectionId } from "@/lib/schema";
import type { Content } from "@/lib/types";
import SiteClient from "./SiteClient";

/* Server-rendered markup of the whole page. It mirrors the design's index.html + app.js builders,
   so the CSS applies unchanged. SiteClient then adds the behaviour (nav, rings, diamond, reveals, popup). */

function isExternal(u: string) {
  return /^https?:/i.test(u || "");
}
function linkProps(href: string) {
  const h = href && href.trim() ? href : "#";
  return isExternal(h) ? { href: h, target: "_blank", rel: "noopener" } : { href: h };
}
function delay(i: number) {
  return ((i * 1.3) % 7).toFixed(1) + "s";
}
type Vars = React.CSSProperties & Record<`--${string}`, string>;

function Media({ image, video, alt, tag }: { image?: string | null; video?: string | null; alt: string; tag: string }) {
  if (video)
    return <video src={mediaUrl(video)} poster={image ? mediaUrl(image) : undefined} muted loop playsInline autoPlay preload="metadata" aria-label={alt} />;
  if (image) return <img src={mediaUrl(image)} alt={alt} decoding="async" loading="lazy" />;
  return <span className="ph-tag">{tag}</span>;
}

/* Ring cards: a still frame. Only the card facing the visitor plays its clip (muted), set by behaviour.ts. */
function RingMedia({ image, video, alt, tag }: { image?: string | null; video?: string | null; alt: string; tag: string }) {
  if (video)
    return <video src={mediaUrl(video) + "#t=0.1"} poster={image ? mediaUrl(image) : undefined} muted loop playsInline preload="metadata" aria-hidden="true" />;
  if (image) return <img src={mediaUrl(image)} alt={alt} decoding="async" loading="lazy" />;
  return <span className="ph-tag">{tag}</span>;
}

/* What a card opens in the viewer: an uploaded file, a YouTube/Vimeo embed, an outside link, or the image. */
function embedUrl(link: string): string | null {
  try {
    const u = new URL(link);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id = "";
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] ?? "");
    }
    if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const v = u.pathname.match(/(\d{5,})/)?.[1];
      if (v) return `https://player.vimeo.com/video/${v}?autoplay=1`;
    }
  } catch {}
  return null;
}
function playable(video: string | null, link: string, image: string | null, title: string) {
  const base = { "data-title": title, "data-poster": image ? mediaUrl(image) : "" };
  if (video) return { ...base, "data-kind": "video", "data-src": mediaUrl(video) };
  const embed = link ? embedUrl(link) : null;
  if (embed) return { ...base, "data-kind": "embed", "data-src": embed };
  if (link && isExternal(link)) return { ...base, "data-kind": "link", "data-src": link };
  if (image) return { ...base, "data-kind": "image", "data-src": mediaUrl(image) };
  return { ...base, "data-kind": "none", "data-src": "" };
}

function RingControls({ label }: { label: string }) {
  return (
    <div className="ring-ctrl">
      <button type="button" className="ring-btn" data-dir="-1" aria-label={`Previous in ${label}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <button type="button" className="ring-btn" data-dir="1" aria-label={`Next in ${label}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
    </div>
  );
}

export default function Site({ c }: { c: Content }) {
  const s = c.settings;
  const title = (id: SectionId) => s.titles[id] ?? "";
  const has: Record<SectionId, boolean> = {
    about: c.about.length > 0,
    what: c.what.length > 0,
    stats: c.stats.length > 0,
    threads: c.threads.length > 0,
    motion: c.motion.length > 0,
    videos: c.videos.length > 0,
    builds: c.builds.length > 0,
    projects: c.projects.length > 0,
    now: c.now.length > 0,
    talk: true,
  };
  const nav = SECTION_IDS.filter((id) => has[id]).map((id) => ({ id, label: s.nav_labels[id] || title(id) }));
  const xLink = c.contacts.find((l) => l.label.trim().toLowerCase() === "x")?.href || "https://x.com/nimi_101";
  const pfp = mediaUrl(s.pfp_path) || "/pfp.jpg";
  const n = c.what.length;
  const cols = n <= 2 ? 2 : n <= 4 ? n : n % 3 === 0 || n === 5 ? 3 : 4;
  const secondaryTarget = has.motion ? "#motion" : has.builds ? "#builds" : "#about";

  return (
    <>
      <div className="bg" aria-hidden="true">
        <div className="ground" />
      </div>

      <nav className="nav" aria-label="Sections">
        <a className="brand" href="#hero">
          {s.name}
          <span>.</span>
        </a>
        <div className="track" id="track">
          <div className="track-in" id="trackIn">
            <span className="ind still" id="ind" aria-hidden="true" />
            <ul id="navList">
              {nav.map((l) => (
                <li key={l.id}>
                  <a href={`#${l.id}`} data-target={l.id}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <a className="x-link" id="xLink" href={xLink} target="_blank" rel="noopener" aria-label={`${s.name} on X (opens in a new tab)`} title="X">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </a>
      </nav>

      <main>
        <section className="hero" id="hero" data-sec>
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <h1 className="mark">
                <span>{s.name}</span>
                <span>.</span>
              </h1>
              <p className="bio">{s.bio}</p>
              <div className="cta-row">
                <a className="btn btn-solid" href="#talk">
                  {s.hero_primary}
                </a>
                <a className="btn btn-line" href={secondaryTarget}>
                  {s.hero_secondary}
                </a>
              </div>
            </div>
            <div className="hero-pfp">
              <img src={pfp} alt={s.pfp_alt} width={340} height={425} fetchPriority="high" />
            </div>
          </div>
        </section>

        {has.about && (
          <section className="s about" id="about" data-sec>
            <div className="wrap">
              <h2 className="title">{title("about")}</h2>
              <div className="about-body" id="aboutBody">
                {c.about.map((p) => (
                  <p key={p.id}>{p.body}</p>
                ))}
              </div>
            </div>
          </section>
        )}

        {has.what && (
          <section className="s" id="what" data-sec>
            <div className="wrap">
              <h2 className="title">{title("what")}</h2>
              <div className="stairs" id="stairs" style={{ "--cols": String(cols) } as Vars}>
                {c.what.map((w) => (
                  <div className="step" key={w.id}>
                    <h3>{w.title}</h3>
                    <p>{w.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {has.stats && (
          <section className="s" id="stats" data-sec>
            <div className="wrap">
              <h2 className="title">{title("stats")}</h2>
              <div className="stat-table" id="statTable">
                {c.stats.map((st) => (
                  <div className="stat" key={st.id}>
                    <span className="stat-label">{st.label}</span>
                    <span
                      className="stat-num"
                      data-value={st.value}
                      data-suffix={st.suffix}
                      aria-label={`${Number(st.value).toLocaleString("en-US")}${st.suffix} ${st.label}`}
                    >
                      {Math.round(st.value).toLocaleString("en-US")}
                      {st.suffix}
                    </span>
                  </div>
                ))}
              </div>
              {s.stats_sample && s.stats_note && <p className="stat-note">{s.stats_note}</p>}
            </div>
          </section>
        )}

        {has.threads && (
          <section className="s" id="threads" data-sec>
            <div className="wrap">
              <h2 className="title">{title("threads")}</h2>
              <div className="threads" id="threadList">
                {c.threads.map((t) => (
                  <div className="t-row" key={t.id}>
                    <p className="t-topic">{t.topic}</p>
                    <p className="t-take">{t.takeaway}</p>
                    <a className="btn t-go" {...linkProps(t.link)} aria-label={`${t.button || "Read"}: ${t.topic}`}>
                      {t.button || "Read"} →
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {has.motion && (
          <section className="s ring-sec" id="motion" data-sec>
            <div className="wrap ring-head">
              <h2 className="title">{title("motion")}</h2>
            </div>
            <div className="ring-stage" id="mStage" aria-roledescription="carousel" aria-label={title("motion")}>
              <div className="ring-tilt">
                <div className="ring" id="ring">
                  {c.motion.map((m, i) => (
                    <div className="rc" key={m.id} role="button" tabIndex={-1} aria-label={`Play ${m.title}`} {...playable(m.video_path, m.link, m.image_path, m.title)}>
                      <div className={`face ph tone-${i % 4}`} style={{ "--d": delay(i) } as Vars}>
                        <RingMedia image={m.image_path} video={m.video_path} alt={m.title} tag="16:9" />
                        <span className="cap">{m.title}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <RingControls label={title("motion")} />
          </section>
        )}

        {has.videos && (
          <section className="s ring-sec" id="videos" data-sec>
            <div className="wrap ring-head">
              <h2 className="title">{title("videos")}</h2>
            </div>
            <div className="ring-stage vstage" id="vStage" aria-roledescription="carousel" aria-label={title("videos")}>
              <div className="ring-tilt">
                <div className="ring ring-v" id="vring">
                  {c.videos.map((v, i) => (
                    <div
                      className="rc"
                      key={v.id}
                      role="button"
                      tabIndex={-1}
                      aria-label={`Play ${v.title || "video"}${v.length ? ", " + v.length : ""}`}
                      {...playable(v.video_path, v.link, v.image_path, v.title)}
                    >
                      <div className="vface">
                        <div className="thumb ph" style={{ "--d": delay(i + 2) } as Vars}>
                          <RingMedia image={v.image_path} alt={v.title} tag="Thumbnail 16:9" />
                        </div>
                        <span className="play" />
                        <span className="len">{v.length || "00:00"}</span>
                        <span className="v-cap">{v.title}</span>
                        <span className="bar" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <RingControls label={title("videos")} />
          </section>
        )}

        {has.builds && (
          <section className="s" id="builds" data-sec>
            <div className="wrap">
              <h2 className="title">{title("builds")}</h2>
              <div className="builds" id="buildGrid">
                {c.builds.map((b, i) => (
                  <article className="build" key={b.id}>
                    <div className={`b-img ph tone-${i % 4}`} style={{ "--d": delay(i + 1) } as Vars}>
                      <Media image={b.image_path} alt={b.title} tag="Image area" />
                    </div>
                    <div className="b-body">
                      <span className="kind">{b.kind}</span>
                      <h3>{b.title}</h3>
                      <p>{b.body}</p>
                      <a className="btn" {...linkProps(b.link)}>
                        {b.button || "View project"}
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {has.projects && (
          <section className="s" id="projects" data-sec>
            <div className="wrap">
              <h2 className="title">{title("projects")}</h2>
              <div className="diamond-wrap" id="projWrap">
                <ul className="diamond" id="projGrid" aria-label={title("projects")}>
                  {c.projects.map((p, i) => {
                    const posts = p.posts.filter((x) => x.url);
                    const name = p.name || "Project";
                    const face = (
                      <span className={`lf ph${p.logo_path ? "" : " ph-logo"}`} style={{ "--d": delay(i + 3) } as Vars}>
                        {p.logo_path ? <img src={mediaUrl(p.logo_path)} alt={`${name} logo`} decoding="async" loading="lazy" /> : "Logo"}
                      </span>
                    );
                    const fl = { "--fd": (5 + ((i * 1.7) % 3)).toFixed(1) + "s", "--fl": (-((i * 1.9) % 6)).toFixed(1) + "s" } as Vars;
                    return (
                      <li className="proj" key={p.id} data-posts={JSON.stringify(posts.map((x) => ({ title: x.title, url: x.url })))} data-name={name}>
                        {posts.length === 1 ? (
                          <a className="logo" style={fl} href={posts[0].url} target="_blank" rel="noopener noreferrer" aria-label={`${name}: open the post (opens in a new tab)`}>
                            {face}
                          </a>
                        ) : posts.length > 1 ? (
                          <button
                            className="logo"
                            style={fl}
                            type="button"
                            aria-haspopup="dialog"
                            aria-expanded="false"
                            aria-controls="postPop"
                            aria-label={`${name}: ${posts.length} posts, open the list`}
                          >
                            {face}
                          </button>
                        ) : (
                          <div className="logo" style={fl} role="img" aria-label={name}>
                            {face}
                          </div>
                        )}
                        <span className="p-label" aria-hidden="true">
                          {name}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </section>
        )}

        {has.now && (
          <section className="s" id="now" data-sec>
            <div className="wrap">
              <h2 className="title">{title("now")}</h2>
              <div className="now-grid" id="nowGrid">
                {c.now.map((x, i) => (
                  <div className="note" key={x.id} style={{ "--d": i * 1.4 + "s" } as Vars}>
                    <h3>{x.title}</h3>
                    <p>{x.status}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {(s.closing_line || s.closing_em) && (
          <section className="closing" id="closing" data-sec>
            <div className="wrap">
              <p>
                {s.closing_line}
                <em>{s.closing_em}</em>
              </p>
            </div>
          </section>
        )}

        <section className="s" id="talk" data-sec>
          <div className="wrap talk-grid">
            <div>
              <h2 className="title" style={{ marginBottom: 20 }}>
                {title("talk")}
              </h2>
              {s.talk_intro && <p className="talk-intro">{s.talk_intro}</p>}
              <div className="c-rows">
                {c.contacts.map((l) => (
                  <a className="c-row" key={l.id} {...linkProps(l.href)}>
                    <span className="c-label">{l.label}</span>
                    <span className="c-value">{l.value}</span>
                  </a>
                ))}
              </div>
            </div>
            <div id="talkForm" />
          </div>
        </section>
      </main>

      <footer className="foot" id="footer" data-sec>
        <div className="wrap">
          <p>{s.footer}</p>
        </div>
      </footer>

      <div className="fab" id="fab">
        <span className="fab-glow" aria-hidden="true" />
        <div className="fab-float">
          <button type="button" id="fabBtn" aria-label={`Send ${s.name} a message`} aria-haspopup="dialog" aria-expanded="false" aria-controls="panel">
            <img src={pfp} alt="" />
          </button>
        </div>
      </div>
      <div className="panel" id="panel" role="dialog" aria-labelledby="panelTitle" hidden>
        <div className="panel-head">
          <h2 id="panelTitle">Send a message</h2>
          <button type="button" className="x" id="panelClose" aria-label="Close message form">
            &times;
          </button>
        </div>
        <div id="panelForm" />
      </div>

      <div className="viewer" id="viewer" hidden>
        <div className="viewer-box" role="dialog" aria-modal="true" aria-labelledby="viewerTitle">
          <div className="viewer-media" id="viewerMedia" />
          <div className="viewer-bar">
            <p id="viewerTitle" />
            <a className="btn" id="viewerOpen" target="_blank" rel="noopener" hidden>
              Open video
            </a>
            <button type="button" className="x viewer-fs" id="viewerFs" aria-label="Full screen" title="Full screen">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
            </button>
            <button type="button" className="x" id="viewerClose" aria-label="Close">
              &times;
            </button>
          </div>
        </div>
      </div>

      <div className="popup" id="popup" hidden>
        <div className="popup-box" role="dialog" aria-modal="true" aria-labelledby="popText">
          <p id="popText">{s.popup_text.replace("{minutes}", String(Math.max(1, Math.round((s.popup_seconds || 180) / 60))))}</p>
          <div className="popup-actions">
            <button type="button" className="btn btn-solid" id="popYes">
              {s.popup_yes}
            </button>
            <button type="button" className="btn btn-line" id="popNo">
              {s.popup_no}
            </button>
          </div>
        </div>
      </div>

      <SiteClient email={s.talk_email} subject={s.talk_subject} popupSeconds={s.popup_seconds || 180} />
    </>
  );
}
