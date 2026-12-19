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
  const yt = u.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}?dnt=1`;
  return null;
}
