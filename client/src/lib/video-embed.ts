// Privacy-respecting video embeds.
//
// youtube.com/embed sets YouTube tracking cookies as soon as the iframe loads,
// i.e. before any consent. youtube-nocookie.com ("privacy-enhanced mode")
// sets none until the viewer presses play. Vimeo honors `dnt=1` by not
// setting tracking cookies or recording session data.
//
// Returns null for unrecognized input so callers can decide what to do.
export function privacyEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const u = raw.trim();
  const yt = u.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (yt) {
    // Keep a start time if the link had one (?t=90, ?start=90, &t=1m30s).
    const t = u.match(/[?&](?:start|t)=(?:(\d+)m)?(\d+)s?\b/);
    const start = t ? Number(t[1] ?? 0) * 60 + Number(t[2]) : 0;
    return `https://www.youtube-nocookie.com/embed/${yt[1]}${start > 0 ? `?start=${start}` : ""}`;
  }
  const vimeo = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([a-zA-Z0-9]+))?/);
  if (vimeo) {
    // Unlisted Vimeo videos need their privacy hash (vimeo.com/ID/HASH or ?h=HASH).
    const hash = vimeo[2] ?? u.match(/[?&]h=([a-zA-Z0-9]+)/)?.[1];
    return `https://player.vimeo.com/video/${vimeo[1]}?${hash ? `h=${hash}&` : ""}dnt=1`;
  }
  return null;
}
