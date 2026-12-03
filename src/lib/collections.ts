// Collection data is imported from line files in content/collections. Later: swap for Astro content collections or a CMS.
import cs from '../content/collections/case-studies.txt?raw';
import blog from '../content/collections/blog.txt?raw';
import pod from '../content/collections/podcasts.txt?raw';
import wp from '../content/collections/whitepapers.txt?raw';
import ev from '../content/collections/events.txt?raw';

const rows = (t: string) => t.split('\n').filter(Boolean).map(l => l.split('|'));
// Route slugs are lowercase; the live site has mixed-case slugs (JVT, AIVoice, ...), so keep both.
export const route = (s: string) => s.toLowerCase();

export type Entry = { slug: string; route: string; title: string; summary?: string; date?: string; meta?: string; href?: string };
export const caseStudies: Entry[] = rows(cs).map(([slug, title, summary]) => ({ slug, route: route(slug), title, summary }));
export const posts: Entry[] = rows(blog).map(([slug, date, title, summary]) => ({ slug, route: slug, date, title, summary }));
export const podcasts: Entry[] = rows(pod).map(([slug, date, meta, title, summary]) => ({ slug, route: slug, date, meta, title, summary }));
export const whitepapers: Entry[] = rows(wp).map(([slug, title, summary]) => ({ slug, route: slug, title, summary }));
export const events: (Entry & { status: string })[] = rows(ev).map(([status, slug, meta, title, href]) => ({ status, slug, route: slug, title, meta, href }));

export const fmt = (d?: string) => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
