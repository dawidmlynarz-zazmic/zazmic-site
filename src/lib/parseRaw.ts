// Turns the extracted line streams in content/raw/pages.txt into page data.
// Line format: "H1|text", "H2|text", "H3|text", "H4|text", "P|text", "A href|label".
import raw from '../content/raw/pages.txt?raw';

export type Card = { title: string; copy: string };
export type Section = { eyebrow?: string; heading?: string; copy: string[]; items: string[]; cards: Card[]; stats: [string, string][]; cta?: { label: string; href: string } };
export type RawPage = { path: string; title: string; headline: string; subhead?: string; cta?: { label: string; href: string }; sections: Section[] };

const STAT = /^[$\d][\d,.]*[+%KM]*\+?$/;
const fixHref = (h: string) => (h.includes('zazmic.com/contact-us') ? '/contact' : h);

function parsePage(block: string): RawPage {
  const [head, ...lines] = block.split('\n').filter(Boolean);
  const [path, title] = head.replace(/^#### /, '').split(' || ');
  const page: RawPage = { path, title, headline: '', sections: [] };
  let cur: Section | null = null;
  let card: Card | null = null;
  let stat: [string, string] | null = null;
  let sawSub = false;
  let eyebrow: string | undefined;
  const open = (heading?: string) => { cur = { eyebrow, heading, copy: [], items: [], cards: [], stats: [] }; eyebrow = undefined; page.sections.push(cur); card = null; stat = null; };
  for (const line of lines) {
    const bar = line.indexOf('|');
    const kind = line.slice(0, bar);
    const text = line.slice(bar + 1);
    if (kind === 'H1') { page.headline = text; continue; }
    if (kind === 'A' || kind.startsWith('A ')) {
      const cta = { label: text, href: fixHref(kind.slice(2)) };
      if (!cur) page.cta = cta; else cur.cta = cta;
      continue;
    }
    if (!cur && kind === 'P' && !sawSub) { page.subhead = text; sawSub = true; continue; }
    if (kind === 'H2') { open(text); continue; }
    if (!cur) open();
    const s = cur as Section;
    if (kind === 'H3' || kind === 'H4') {
      if (STAT.test(text)) { stat = [text, '']; s.stats.push(stat); card = null; }
      else { card = { title: text, copy: '' }; s.cards.push(card); stat = null; }
      continue;
    }
    if (/^Why Zazmic[:?]?$|^Feature Case$/.test(text)) { eyebrow = text; continue; }
    if (stat) { stat[1] = text; stat = null; continue; }
    if (card && !card.copy) { card.copy = text; continue; }
    if (card && card.copy) { if (text.length < 90 && s.copy.length) { card.copy += ' ' + text; } else { card = null; s.copy.push(text); } continue; }
    if (text.length >= 90 || /[:?]$/.test(text) || (!s.items.length && !s.copy.length) ) s.copy.push(text);
    else s.items.push(text);
  }
  return page;
}

export const pages: RawPage[] = raw.split(/^(?=#### )/m).filter(b => b.startsWith('#### ')).map(parsePage);
export const getPage = (path: string) => pages.find(p => p.path === path);
