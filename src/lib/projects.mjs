// Shared helpers for the projects pages.
export const STATUS = {
  demo: 'Live demo',
  replay: 'Recorded run',
  lab: 'Lab',
  'case-study': 'Case study',
  building: 'In progress',
};

export const byDate = (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf();

export const fmt = (d) => d.toISOString().slice(0, 10);

// youtu.be/<id> or youtube.com/watch?v=<id> -> privacy-friendly embed URL
export function youtubeEmbed(url) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

// The buttons a project offers, in order of importance.
export function actions(p) {
  const d = p.data;
  const a = [];
  if (d.demo) a.push({ label: d.status === 'replay' ? 'Play the recorded run' : 'Launch demo', href: d.demo, primary: true });
  if (d.link) a.push({ label: 'Open project page', href: d.link, primary: !d.demo });
  if (d.post) a.push({ label: 'Read the write-up', href: `/posts/${d.post}/`, primary: !d.demo && !d.link });
  if (d.video) a.push({ label: 'Watch video', href: d.video, external: true });
  if (d.repo) a.push({ label: 'View code', href: d.repo, external: true });
  return a;
}
