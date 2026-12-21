// scripts/generate.mjs: builds data-driven SVGs, themed banners/cards, and README.md.
// Requires Node 20+ and GH_TOKEN (or GITHUB_TOKEN). Fails loudly if any API fetch fails.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const USER = process.env.GH_USER || 'xchan404';
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';

const CFG = {
  maxLangs: 6,
  tagline: 'Software Engineer',
  typingLines: [
    'Mohamed Soliman (Xchan)',
    'Software Engineering @ Alamein International University',
    'Systems Programming & Kernel Memory Forensics',
    'Cloud Infrastructure on AWS & Microsoft Azure',
    'Full-Stack Engineering — FastAPI, Next.js, TypeScript',
  ],
  techGroups: [
    { label: 'Languages', items: ['C', 'C++', 'Python', 'TypeScript', 'JavaScript', 'Bash', 'SQL'] },
    { label: 'Backend & AI', items: ['FastAPI', 'PostgreSQL', 'pgvector', 'LangGraph', 'Express', 'MongoDB'] },
    { label: 'Frontend', items: ['Next.js', 'React', 'Tailwind CSS', 'Vite', 'HTML / CSS'] },
    { label: 'Cloud & Infra', items: ['AWS (EC2, EBS, S3)', 'Azure (VNet, NSG, Blob, RBAC)', 'Docker', 'Linux ARM64', 'Caddy'] },
  ],
  featured: [
    {
      repo: 'KETA',
      stack: ['C', 'C++', 'Linux ARM64', 'Shell'],
      desc: 'Android ARM64 kernel memory forensics research module with Generic Netlink IPC.',
    },
    {
      repo: 'Chat2Query',
      stack: ['Python', 'FastAPI', 'Next.js', 'PostgreSQL', 'LangGraph'],
      desc: 'Multi-tenant Text-to-SQL and document RAG engine with AST SQL safety validation.',
    },
    {
      repo: 'pubg-oracle',
      stack: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'AWS'],
      desc: 'CSE363 cloud project: AI account valuation, Caddy TLS, and MCP server on AWS.',
    },
    {
      repo: 'pubg-oracle-azure',
      stack: ['Python', 'Docker', 'Azure', 'Bash'],
      desc: 'Azure deployment with VNet/NSG isolation, managed disk snapshots, Blob SAS, and RBAC.',
    },
    {
      repo: 'Track-it',
      stack: ['JavaScript', 'TypeScript', 'React', 'Express', 'MongoDB'],
      desc: 'Full-stack career and learning roadmap platform with skill tracking.',
    },
  ],
  banners: {
    about: 'About',
    techstack: 'Tech stack',
    projects: 'Featured projects',
    numbers: 'GitHub numbers',
    contrib: 'Contributions',
    building: 'Currently building',
    contact: 'Contact',
  },
};

export const THEMES = {
  anime: {
    bg: '#14122b',
    panel: '#1f1b44',
    chipBg: '#171436',
    ink: '#f6f1ff',
    mute: '#bdb6e3',
    line: '#f6f1ff',
    a: '#ff7eb6',
    b: '#5ee7ff',
    cut: 16,
    sky: ['#0f0c29', '#1a1445', '#2b1d5c', '#4a2a73', '#7a3a85'],
    lv: ['#2a2560', '#6b3a78', '#a8498f', '#ff7eb6', '#ffd1e6'],
    bars: ['#ff7eb6', '#5ee7ff', '#ffd166', '#a78bfa', '#7ee081', '#ff9f68'],
    fx: true,
    round: false,
  },
  neutral: {
    bg: '#ffffff',
    panel: '#f4f4f1',
    chipBg: '#ffffff',
    ink: '#1b1b1b',
    mute: '#545454',
    line: '#c9c9c4',
    a: '#2f4bc4',
    b: '#2f4bc4',
    cut: 0,
    lv: ['#e6e6e1', '#c3cdf2', '#8fa3e6', '#5870d3', '#2f4bc4'],
    bars: ['#2f4bc4', '#5870d3', '#8fa3e6', '#6b7280', '#9ca3af', '#c3cdf2'],
    fx: false,
    round: true,
  },
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FONT_D = `'Arial Black','Segoe UI Black',Impact,sans-serif`;
const FONT_B = `system-ui,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
const FONT_M = `ui-monospace,'SFMono-Regular',Menlo,Consolas,monospace`;
const n = (v) => Number(v).toLocaleString('en-US');
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);

const css = (t, extra = '') =>
  `text{font-family:${FONT_B}}.d{font-family:${FONT_D};font-style:italic}.m{font-family:${FONT_M}}` +
  `.snap{transform-box:fill-box;transform-origin:center;animation:snap ${t.fx ? 0.55 : 0.3}s cubic-bezier(.2,.9,.3,1.2) both}` +
  `@keyframes snap{from{transform:translateY(6px) scale(.99)}to{transform:none}}` +
  `${extra}` +
  `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

const svg = (w, h, title, desc, style, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t d">` +
  `<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc><style>${style}</style>${body}</svg>`;

const poly = (x, y, w, h, c) =>
  c > 0
    ? `${x},${y} ${x + w - c},${y} ${x + w},${y + c} ${x + w},${y + h} ${x + c},${y + h} ${x},${y + h - c}`
    : `${x},${y} ${x + w},${y} ${x + w},${y + h} ${x},${y + h}`;

const panel = (t, x, y, w, h, c = t.cut) =>
  (t.fx ? `<polygon points="${poly(x + 6, y + 6, w, h, c)}" fill="${t.a}"/>` : '') +
  `<polygon points="${poly(x, y, w, h, c)}" fill="${t.panel}" stroke="${t.line}" stroke-width="2" stroke-linejoin="round"/>`;

/* ---------------- SVG components ---------------- */

function scene(t) {
  const r = rng(7);
  const Y = [0, 70, 120, 165, 205];
  const Hh = [70, 50, 45, 40, 130];
  let s = t.sky.map((c, i) => `<rect y="${Y[i]}" width="900" height="${Hh[i]}" fill="${c}"/>`).join('');
  for (let i = 0; i < 38; i++) {
    s += `<circle class="tw" style="animation-duration:${(2 + r() * 3).toFixed(1)}s;animation-delay:-${(r() * 4).toFixed(1)}s" cx="${(r() * 900).toFixed(0)}" cy="${(r() * 170).toFixed(0)}" r="${(0.8 + r() * 1.3).toFixed(1)}" fill="#fff"/>`;
  }
  s +=
    `<g class="moon"><circle cx="812" cy="92" r="52" fill="none" stroke="#ffd166" stroke-opacity=".3" stroke-width="3"/>` +
    `<circle cx="812" cy="92" r="38" fill="#fff3d6"/><circle cx="802" cy="83" r="7" fill="#f0dcb8"/><circle cx="824" cy="101" r="4" fill="#f0dcb8"/></g>`;
  for (let x = 0; x < 900; ) {
    const w = 18 + r() * 26;
    const h = 34 + r() * 56;
    s += `<rect x="${x.toFixed(0)}" y="${(330 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="#2a1f5e"/>`;
    x += w + 2;
  }
  let wins = '';
  for (let x = -10; x < 900; ) {
    const w = 30 + r() * 40;
    const h = 44 + r() * 58;
    const top = 330 - h;
    s += `<rect x="${x.toFixed(0)}" y="${top.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="#14102e"/>`;
    if (r() < 0.3) s += `<rect x="${(x + w / 2).toFixed(0)}" y="${(top - 16).toFixed(0)}" width="2" height="16" fill="#14102e"/>`;
    for (let cx = x + 6; cx < x + w - 10; cx += 11) {
      for (let cy = top + 8; cy < 322; cy += 14) {
        if (r() < 0.2) {
          wins += `<rect class="win" style="animation-duration:${(4 + r() * 5).toFixed(1)}s;animation-delay:-${(r() * 6).toFixed(1)}s" x="${cx.toFixed(0)}" y="${cy.toFixed(0)}" width="5" height="7" fill="#ffd166"/>`;
        }
      }
    }
    x += w + 3;
  }
  let petals = '';
  for (let i = 0; i < 12; i++) {
    const x = 30 + ((i * 197) % 840);
    const drift = (i % 2 ? 1 : -1) * (30 + i * 6);
    petals += `<path class="petal" style="--x:${drift}px;animation-duration:${9 + ((i * 7) % 8)}s;animation-delay:-${(i * 5) % 14}s" d="M${x} -20q12 8 0 20q-12-12 0-20z"/>`;
  }
  return s + wins + `<g fill="${t.a}" opacity=".85">${petals}</g>`;
}

export function header(t, d) {
  const fs = Math.max(30, Math.min(48, Math.floor(500 / (d.name.length * 0.62))));
  const frame = poly(48, 60, 170, 170, 20);
  const img = `<image href="${d.avatar}" x="48" y="60" width="170" height="170" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>`;
  if (!t.fx) {
    const body =
      `<rect width="900" height="330" fill="${t.bg}"/>` +
      panel(t, 2, 2, 886, 300, 0) +
      `<clipPath id="av"><circle cx="133" cy="152" r="80"/></clipPath>` +
      `<image href="${d.avatar}" x="53" y="72" width="160" height="160" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>` +
      `<circle cx="133" cy="152" r="80" fill="none" stroke="${t.a}" stroke-width="4"/>` +
      `<text class="d" x="256" y="160" font-size="${fs}" font-weight="900" fill="${t.ink}">${esc(d.name)}</text>` +
      `<text x="258" y="200" font-size="22" fill="${t.b}">@${esc(d.login)}</text>` +
      `<text x="258" y="238" font-size="18" fill="${t.mute}">${esc((d.bio || CFG.tagline).slice(0, 70))}</text>`;
    return svg(900, 330, `${d.name} on GitHub`, `Profile header for ${d.name}, @${d.login}`, css(t), body);
  }
  const hp = '3,3 863,3 887,27 887,317 27,317 3,293';
  const extra =
    `.tw{animation:tw 3s ease-in-out infinite}@keyframes tw{50%{opacity:.25}}` +
    `.win{animation:blink 6s linear infinite}@keyframes blink{0%,86%,100%{opacity:1}90%{opacity:.15}}` +
    `.moon{transform-box:fill-box;transform-origin:center;animation:breathe 7s ease-in-out infinite}@keyframes breathe{50%{transform:scale(1.04)}}` +
    `.petal{transform-box:fill-box;transform-origin:center;animation:fall 10s linear infinite}@keyframes fall{from{transform:translate(0,0) rotate(0)}to{transform:translate(var(--x),360px) rotate(540deg)}}` +
    `.name{animation:slide .7s steps(8,end) .15s both}@keyframes slide{from{opacity:0;transform:translateX(-36px)}to{opacity:1;transform:none}}` +
    `.rule{transform-box:fill-box;transform-origin:left center;animation:grow .6s cubic-bezier(.2,.8,.3,1) .7s both}@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;
  const body =
    `<clipPath id="hp"><polygon points="${hp}"/></clipPath><clipPath id="av"><polygon points="${frame}"/></clipPath>` +
    `<polygon points="${hp}" transform="translate(7 7)" fill="${t.a}"/><g clip-path="url(#hp)">${scene(t)}</g>` +
    `<polygon points="${hp}" fill="none" stroke="${t.line}" stroke-width="3" stroke-linejoin="round"/>` +
    `<g class="snap"><polygon points="${frame}" transform="translate(8 8)" fill="${t.b}"/>${img}<polygon points="${frame}" fill="none" stroke="${t.a}" stroke-width="4" stroke-linejoin="round"/></g>` +
    `<g class="name"><text class="d" x="260" y="126" font-size="${fs}" font-weight="900" fill="none" stroke="${t.a}" stroke-width="2" transform="translate(4 4)">${esc(d.name)}</text>` +
    `<text class="d" x="260" y="126" font-size="${fs}" font-weight="900" fill="${t.ink}">${esc(d.name)}</text></g>` +
    `<polygon class="rule" points="262,140 392,140 384,148 254,148" fill="${t.a}"/>` +
    `<text x="262" y="176" font-size="22" font-weight="700" fill="${t.b}">@${esc(d.login)}</text>` +
    `<text x="262" y="210" font-size="18" fill="#efe6ff">${esc((d.bio || CFG.tagline).slice(0, 70))}</text>`;
  return svg(900, 330, `${d.name} on GitHub`, `Night city scene with moon and falling sakura petals. Profile header for ${d.name}, @${d.login}`, css(t, extra), body);
}

export function banner(t, text) {
  const extra =
    `.glide{transform-box:fill-box;transform-origin:left center;animation:glide .6s cubic-bezier(.2,.8,.3,1) both}@keyframes glide{from{transform:translateX(-10px)}to{transform:none}}` +
    `.pulse{animation:pulse 5s ease-in-out infinite}@keyframes pulse{0%,100%{opacity:.95}50%{opacity:.55}}` +
    `.sweep{transform-box:fill-box;transform-origin:left center;animation:sweep 6s ease-in-out infinite}@keyframes sweep{0%,100%{transform:scaleX(.7)}50%{transform:scaleX(1)}}`;
  const accent = t.fx
    ? `<polygon points="2,4 20,4 8,48 2,48" fill="${t.a}"/>` +
      `<polygon class="pulse" points="26,4 34,4 22,48 14,48" fill="${t.b}"/>` +
      `<polygon class="sweep" points="650,24 868,24 862,28 644,28" fill="${t.b}" opacity=".45"/>`
    : `<rect x="2" y="4" width="6" height="44" fill="${t.a}"/>` +
      `<rect class="sweep" x="680" y="25" width="188" height="3" rx="1.5" fill="${t.a}" opacity=".35"/>`;
  const body =
    `<g class="snap">` +
    panel(t, 2, 4, 886, 44, t.fx ? 14 : 0) +
    accent +
    `<text class="d glide" x="${t.fx ? 54 : 24}" y="35" font-size="22" font-weight="900" fill="${t.ink}">${esc(text)}</text>` +
    `</g>`;
  return svg(900, 56, text, text, css(t, extra), body);
}

export function techstack(t) {
  const rowH = 54;
  const padY = 22;
  const H = padY * 2 + CFG.techGroups.length * rowH;
  const extra =
    `.chip{animation:snap .45s cubic-bezier(.2,.9,.3,1.2) both}` +
    `.dot{animation:dot 4.5s ease-in-out infinite}@keyframes dot{0%,100%{opacity:1}50%{opacity:.45}}`;
  let body = panel(t, 2, 2, 886, H - 10, t.cut);

  CFG.techGroups.forEach((group, gi) => {
    const y = padY + gi * rowH;
    body += `<text x="26" y="${y + 28}" font-size="14" font-weight="700" fill="${t.mute}">${esc(group.label)}</text>`;
    let cx = 152;
    group.items.forEach((item, ii) => {
      const charW = 7.8;
      const w = Math.round(item.length * charW + 30);
      const chipY = y + 8;
      const delay = (0.08 + gi * 0.08 + ii * 0.04).toFixed(2);
      const accent = t.bars[(gi + ii) % t.bars.length];
      const box = t.fx
        ? `<polygon points="${poly(cx, chipY, w, 30, 7)}" fill="${t.chipBg}" stroke="${accent}" stroke-width="1.5" stroke-linejoin="round"/>`
        : `<rect x="${cx}" y="${chipY}" width="${w}" height="30" rx="5" fill="${t.chipBg}" stroke="${t.line}" stroke-width="1.5"/>`;
      body +=
        `<g class="chip" style="animation-delay:${delay}s">` +
        box +
        `<circle class="dot" style="animation-delay:-${((gi + ii) * 0.7).toFixed(1)}s" cx="${cx + 12}" cy="${chipY + 15}" r="3.5" fill="${accent}"/>` +
        `<text class="m" x="${cx + 22}" y="${chipY + 19}" font-size="12.5" font-weight="600" fill="${t.ink}">${esc(item)}</text>` +
        `</g>`;
      cx += w + 8;
    });
  });

  const alt = CFG.techGroups.map((g) => `${g.label}: ${g.items.join(', ')}`).join(' | ');
  return svg(900, H, 'Tech stack', alt, css(t, extra), body);
}

export function projectCard(t, p, repoMeta, index) {
  const H = 92;
  const extra =
    `.accent{animation:pulse 5s ease-in-out infinite}@keyframes pulse{0%,100%{opacity:1}50%{opacity:.55}}`;
  const delay = (0.08 + index * 0.07).toFixed(2);
  let body = `<g class="snap" style="animation-delay:${delay}s">` + panel(t, 2, 2, 886, H - 10, t.fx ? 14 : 0);

  if (t.fx) {
    body += `<polygon class="accent" points="2,2 14,2 6,82 2,82" fill="${t.a}"/>`;
  } else {
    body += `<rect class="accent" x="2" y="2" width="6" height="80" fill="${t.a}"/>`;
  }

  const titleX = t.fx ? 28 : 24;
  body += `<text class="d" x="${titleX}" y="34" font-size="20" font-weight="900" fill="${t.ink}">${esc(p.repo)}</text>`;

  const metaParts = [];
  if (repoMeta?.primaryLanguage?.name || repoMeta?.language) {
    metaParts.push(repoMeta.primaryLanguage?.name || repoMeta.language);
  }
  if (repoMeta && repoMeta.stargazers_count > 0) {
    metaParts.push(`${n(repoMeta.stargazers_count)} star${repoMeta.stargazers_count === 1 ? '' : 's'}`);
  }
  if (metaParts.length) {
    const labelX = titleX + Math.round(p.repo.length * 11.2) + 20;
    body += `<text class="m" x="${labelX}" y="33" font-size="12" fill="${t.b}">${esc(metaParts.join(' · '))}</text>`;
  }

  // Right-aligned stack chips
  let rightX = 868;
  for (let i = p.stack.length - 1; i >= 0; i--) {
    const s = p.stack[i];
    const w = Math.round(s.length * 7.2 + 20);
    rightX -= w;
    const chipY = 14;
    const accent = t.bars[i % t.bars.length];
    if (t.fx) {
      body += `<polygon points="${poly(rightX, chipY, w, 24, 6)}" fill="${t.chipBg}" stroke="${accent}" stroke-width="1.2"/>`;
    } else {
      body += `<rect x="${rightX}" y="${chipY}" width="${w}" height="24" rx="4" fill="${t.chipBg}" stroke="${t.line}" stroke-width="1.2"/>`;
    }
    body += `<text class="m" x="${rightX + w / 2}" y="30" font-size="11.5" text-anchor="middle" fill="${t.ink}">${esc(s)}</text>`;
    rightX -= 7;
  }

  body += `<text x="${titleX}" y="63" font-size="14.5" fill="${t.mute}">${esc(p.desc)}</text></g>`;
  const alt = `${p.repo} (${p.stack.join(', ')}): ${p.desc}`;
  return svg(900, H, p.repo, alt, css(t, extra), body);
}

export function stats(t, d) {
  const extra = `.barpulse{animation:barpulse 5s ease-in-out infinite}@keyframes barpulse{0%,100%{opacity:1}50%{opacity:.55}}`;
  const tiles = d.stats
    .map((s, i) => {
      const x = 2 + i * 229;
      return (
        `<g class="snap" style="animation-delay:${(0.12 + i * 0.08).toFixed(2)}s">${panel(t, x, 4, 205, 130)}` +
        `<polygon class="barpulse" style="animation-delay:-${(i * 0.9).toFixed(1)}s" points="${x + 18},22 ${x + 62},22 ${x + 56},28 ${x + 18},28" fill="${t.a}"/>` +
        `<text x="${x + 18}" y="58" font-size="15" fill="${t.mute}">${esc(s.k)}</text>` +
        `<text class="d" x="${x + 18}" y="108" font-size="46" font-weight="900" fill="${t.ink}">${n(s.v)}</text></g>`
      );
    })
    .join('');
  return svg(
    900,
    150,
    'GitHub numbers',
    d.stats.map((s) => `${n(s.v)} ${s.k.toLowerCase()}`).join(', '),
    css(t, extra),
    tiles
  );
}

export function languages(t, d) {
  const rows = d.langs.slice(0, CFG.maxLangs);
  const tot = d.langs.reduce((s, [, v]) => s + v, 0) || 1;
  const H = 36 + Math.max(rows.length, 1) * 38;
  const extra = `.bar{transform-box:fill-box;transform-origin:left center;animation:grow .9s cubic-bezier(.2,.8,.3,1) both}@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;
  const sk = (x, y, w) => `${x + 6},${y} ${x + w + 6},${y} ${x + w},${y + 14} ${x},${y + 14}`;
  const items = rows
    .map(([name, bytes], i) => {
      const pct = (bytes / tot) * 100;
      const y = 36 + i * 38;
      const w = Math.max(6, (670 * pct) / 100);
      return (
        `<text x="28" y="${y}" font-size="16" fill="${t.ink}">${esc(name)}</text>` +
        `<text x="178" y="${y}" font-size="16" text-anchor="end" fill="${t.mute}">${pct.toFixed(1)}%</text>` +
        `<polygon points="${sk(196, y - 13, 670)}" fill="${t.bg}" stroke="${t.line}" stroke-opacity=".35"/>` +
        `<polygon class="bar" style="animation-delay:${(0.15 + i * 0.08).toFixed(2)}s" points="${sk(196, y - 13, w)}" fill="${t.bars[i % t.bars.length]}"/>`
      );
    })
    .join('');
  return svg(
    900,
    H + 10,
    'Top languages',
    rows.map(([k, v]) => `${k} ${((v / tot) * 100).toFixed(1)}%`).join(', '),
    css(t, extra),
    panel(t, 2, 2, 886, H - 6) + items
  );
}

export function contrib(t, cal) {
  if (!cal || !Array.isArray(cal.weeks) || cal.weeks.length === 0) {
    throw new Error('Cannot render contribution SVG: missing contributionCalendar data');
  }
  const weeks = cal.weeks.slice(-53);
  const max = Math.max(1, ...weeks.flatMap((w) => w.contributionDays.map((x) => x.contributionCount)));
  const lvl = (c) => (c === 0 ? 0 : Math.min(4, Math.ceil((4 * c) / max)));
  const rx = t.round ? 3 : 0;
  const cols = weeks
    .map(
      (w, i) =>
        `<g class="pop" style="animation-delay:${(i * 0.018).toFixed(3)}s">` +
        w.contributionDays
          .map(
            (day) =>
              `<rect x="${26 + i * 16}" y="${56 + new Date(day.date).getUTCDay() * 16}" width="13" height="13" rx="${rx}" fill="${t.lv[lvl(day.contributionCount)]}"><title>${esc(day.date)}: ${day.contributionCount}</title></rect>`
          )
          .join('') +
        '</g>'
    )
    .join('');
  const legend =
    `<text x="640" y="196" font-size="13" fill="${t.mute}">Less</text>` +
    t.lv.map((c, i) => `<rect x="${676 + i * 18}" y="185" width="13" height="13" rx="${rx}" fill="${c}"/>`).join('') +
    `<text x="772" y="196" font-size="13" fill="${t.mute}">More</text>`;
  const extra = `.pop{transform-box:fill-box;transform-origin:center;animation:pop .4s ease-out both}@keyframes pop{from{transform:translateY(4px)}to{transform:none}}`;
  const total = `${n(cal.totalContributions)} contributions in the last year`;
  return svg(
    900,
    214,
    total,
    total,
    css(t, extra),
    panel(t, 2, 2, 886, 200) + `<text class="d" x="26" y="38" font-size="20" font-weight="900" fill="${t.ink}">${total}</text>` + cols + legend
  );
}

/* ---------------- GitHub API fetchers (fail loudly) ---------------- */

function requireToken() {
  if (!TOKEN) {
    throw new Error('Missing GH_TOKEN or GITHUB_TOKEN environment variable. Refusing to write placeholder data.');
  }
}

const HEAD = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'xchan404-profile-generator',
  Authorization: `Bearer ${TOKEN}`,
};

async function rest(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers: HEAD });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`GitHub REST ${path} failed with HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function fetchAllOwnedRepos(user) {
  const all = [];
  for (let page = 1; ; page++) {
    const batch = await rest(`/users/${user}/repos?per_page=100&type=owner&sort=pushed&page=${page}`);
    if (!Array.isArray(batch)) {
      throw new Error(`Unexpected /users/${user}/repos payload on page ${page}`);
    }
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all.filter((r) => !r.fork);
}

async function fetchLanguageBytes(repos) {
  const tot = {};
  await Promise.all(
    repos.map(async (r) => {
      const langs = await rest(`/repos/${r.full_name}/languages`);
      if (!langs || typeof langs !== 'object') {
        throw new Error(`Invalid language payload for ${r.full_name}`);
      }
      for (const [k, v] of Object.entries(langs)) {
        if (typeof v !== 'number') {
          throw new Error(`Invalid byte count for ${r.full_name} language ${k}`);
        }
        tot[k] = (tot[k] || 0) + v;
      }
    })
  );
  const sorted = Object.entries(tot).sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) {
    throw new Error('Aggregated language bytes across repositories is empty');
  }
  return sorted;
}

async function fetchCalendar(user) {
  const query =
    'query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}';
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...HEAD, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { u: user } }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`GitHub GraphQL contributionCalendar failed with HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL returned errors: ${JSON.stringify(payload.errors)}`);
  }
  const cal = payload?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!cal || typeof cal.totalContributions !== 'number' || !Array.isArray(cal.weeks) || cal.weeks.length === 0) {
    throw new Error('GitHub GraphQL returned invalid or empty contributionCalendar');
  }
  return cal;
}

async function fetchAvatarDataUri(url) {
  if (!url) throw new Error('User avatar_url is missing');
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}s=240`);
  if (!res.ok) {
    throw new Error(`Avatar fetch failed with HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) {
    throw new Error('Fetched avatar image is empty');
  }
  const mime = res.headers.get('content-type') || 'image/jpeg';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

/* ---------------- main ---------------- */

async function main() {
  requireToken();

  const user = await rest(`/users/${USER}`);
  if (typeof user.public_repos !== 'number' || typeof user.followers !== 'number' || !user.login) {
    throw new Error('User API response is missing required numeric/profile fields');
  }

  const repos = await fetchAllOwnedRepos(USER);
  const [langs, cal, av] = await Promise.all([
    fetchLanguageBytes(repos),
    fetchCalendar(USER),
    fetchAvatarDataUri(user.avatar_url),
  ]);

  const sum = (k) => repos.reduce((s, r) => s + Number(r[k] || 0), 0);
  const repoMap = new Map(repos.map((r) => [r.name, r]));

  const d = {
    name: user.name || user.login,
    login: user.login,
    bio: user.bio,
    avatar: av,
    langs,
    stats: [
      { k: 'Repositories', v: user.public_repos },
      { k: 'Stars earned', v: sum('stargazers_count') },
      { k: 'Forks', v: sum('forks_count') },
      { k: 'Followers', v: user.followers },
    ],
  };

  await mkdir(new URL('assets/', ROOT), { recursive: true });

  for (const [themeName, t] of Object.entries(THEMES)) {
    const out = {
      header: header(t, d),
      techstack: techstack(t),
      stats: stats(t, d),
      languages: languages(t, d),
      contrib: contrib(t, cal),
    };
    for (const [k, label] of Object.entries(CFG.banners)) {
      out[`banner-${k}`] = banner(t, label);
    }
    CFG.featured.forEach((p, idx) => {
      out[`project-${p.repo.toLowerCase()}`] = projectCard(t, p, repoMap.get(p.repo), idx);
    });
    for (const [fileKey, content] of Object.entries(out)) {
      await writeFile(new URL(`assets/${themeName}-${fileKey}.svg`, ROOT), content);
    }
  }

  const totBytes = langs.reduce((s, [, v]) => s + v, 0);
  const statsAlt = 'GitHub numbers: ' + d.stats.map((s) => `${n(s.v)} ${s.k.toLowerCase()}`).join(', ');
  const langsAlt =
    'Top languages by code size: ' +
    langs
      .slice(0, CFG.maxLangs)
      .map(([k, v]) => `${k} ${((v / totBytes) * 100).toFixed(1)}%`)
      .join(', ');
  const contribAlt = `${n(cal.totalContributions)} contributions in the last year`;
  const updatedDate = new Date().toISOString().slice(0, 10);

  const template = await readFile(new URL('README.template.md', ROOT), 'utf8');
  const rendered = template
    .replaceAll('{{HEADER_ALT}}', esc(`${d.name}, @${d.login}`))
    .replaceAll('{{TYPING_ALT}}', esc(CFG.typingLines.join(' | ')))
    .replaceAll('{{TECHSTACK_ALT}}', esc(CFG.techGroups.map((g) => `${g.label}: ${g.items.join(', ')}`).join(' | ')))
    .replaceAll('{{STATS_ALT}}', esc(statsAlt))
    .replaceAll('{{LANGS_ALT}}', esc(langsAlt))
    .replaceAll('{{CONTRIB_ALT}}', esc(contribAlt))
    .replaceAll('{{UPDATED_DATE}}', updatedDate);

  if (/\{\{[A-Z_]+\}\}/.test(rendered)) {
    throw new Error('Unreplaced placeholder detected in README.template.md');
  }

  await writeFile(new URL('README.md', ROOT), rendered);

  console.log(
    JSON.stringify({
      user: d.login,
      public_repos: user.public_repos,
      owned_non_fork_repos: repos.length,
      stars: sum('stargazers_count'),
      forks: sum('forks_count'),
      followers: user.followers,
      top_languages: langs.slice(0, CFG.maxLangs).map(([k, v]) => `${k}:${((v / totBytes) * 100).toFixed(1)}%`),
      contributions_last_year: cal.totalContributions,
      updated: updatedDate,
    })
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`ERROR: ${err?.stack || err}`);
    process.exit(1);
  });
}
