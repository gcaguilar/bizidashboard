import { formatDateTimeLabel } from '@/lib/format';
import { getBrandName, getSiteUrl } from '@/lib/site';

export const EMBED_THEMES = ['auto', 'light', 'dark'] as const;
export type EmbedTheme = (typeof EMBED_THEMES)[number];

export type EmbedStat = {
  label: string;
  value: string;
  detail?: string;
};

export type EmbedPageKind = 'station' | 'district' | 'report' | 'insight';

export type EmbedPageModel = {
  kind: EmbedPageKind;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  stats?: EmbedStat[];
  summary?: string;
  note?: string;
  canonicalPath: string;
  updatedAt?: string | null;
};

export function escapeEmbedHtml(value: unknown): string {
  const text =
    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
      ? String(value)
      : '';
  return (
    text
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, '')
      .replace(/&/gu, '&amp;')
      .replace(/</gu, '&lt;')
      .replace(/>/gu, '&gt;')
      .replace(/"/gu, '&quot;')
      .replace(/'/gu, '&#39;')
  );
}

function normalizeThemeToken(value: string | null | undefined): EmbedTheme | null {
  if (typeof value !== 'string') return null;
  const token = value.trim().toLowerCase();
  if (!token) return null;
  if (token === 'light' || token === 'claro') return 'light';
  if (token === 'dark' || token === 'oscuro') return 'dark';
  if (token === 'auto' || token === 'automatico' || token === 'automático') return 'auto';
  return null;
}

export function normalizeEmbedTheme(value: string | null | undefined): EmbedTheme {
  return normalizeThemeToken(value) ?? 'auto';
}

export function resolveEmbedThemeFromSearch(
  search: string | URLSearchParams | null | undefined,
): EmbedTheme {
  const params =
    search instanceof URLSearchParams
      ? search
      : new URLSearchParams(typeof search === 'string' ? search : '');

  return (
    normalizeThemeToken(params.get('tema')) ??
    normalizeThemeToken(params.get('theme')) ??
    'auto'
  );
}

function safePublicUrl(siteUrl: string, path: string): string {
  const fallbackPath = path.startsWith('/') && !path.startsWith('//') ? path : '/';
  try {
    const base = new URL(siteUrl);
    if (base.protocol !== 'https:' && base.protocol !== 'http:') {
      return fallbackPath;
    }
    if (!fallbackPath.startsWith('/') || fallbackPath.startsWith('//')) {
      return base.origin;
    }
    const resolved = new URL(fallbackPath, base.origin);
    if (resolved.origin !== base.origin) return base.origin;
    return resolved.toString();
  } catch {
    return fallbackPath;
  }
}

const EMBED_CSS = `
:root{color-scheme:light dark;--embed-bg:#ffffff;--embed-card:#f8fafc;--embed-fg:#0f172a;--embed-muted:#475569;--embed-border:#cbd5e1;--embed-accent:#b91c1c;--embed-accent-fg:#ffffff}
html[data-theme="light"]{color-scheme:light}
html[data-theme="dark"]{color-scheme:dark;--embed-bg:#0b1220;--embed-card:#111a2e;--embed-fg:#f8fafc;--embed-muted:#cbd5e1;--embed-border:#334155;--embed-accent:#f87171;--embed-accent-fg:#1f0909}
@media (prefers-color-scheme:dark){html[data-theme="auto"]{color-scheme:dark;--embed-bg:#0b1220;--embed-card:#111a2e;--embed-fg:#f8fafc;--embed-muted:#cbd5e1;--embed-border:#334155;--embed-accent:#f87171;--embed-accent-fg:#1f0909}}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--embed-bg);color:var(--embed-fg)}
body{font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.4;overflow-wrap:anywhere}
.embed-shell{display:flex;flex-direction:column;gap:.75rem;min-height:100vh;padding:clamp(.75rem,3vw,1.25rem);background:var(--embed-bg)}
.embed-card{display:flex;flex-direction:column;gap:.75rem;border:1px solid var(--embed-border);border-radius:.9rem;background:var(--embed-card);padding:clamp(.85rem,3vw,1.15rem);min-width:0}
.embed-top{display:flex;flex-wrap:wrap;align-items:center;gap:.45rem;font-size:.68rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--embed-muted)}
.embed-badge{display:inline-flex;align-items:center;border-radius:999px;background:var(--embed-accent);color:var(--embed-accent-fg);padding:.22rem .55rem;letter-spacing:.03em;text-transform:none;font-size:.7rem;line-height:1.1}
.embed-title{margin:0;font-size:clamp(1.15rem,5vw,1.65rem);line-height:1.15;font-weight:900}
.embed-subtitle{margin:0;color:var(--embed-muted);font-size:.86rem}
.embed-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(6.5rem,1fr));gap:.5rem;margin:0}
.embed-stat{display:flex;flex-direction:column;gap:.15rem;min-width:0;border:1px solid var(--embed-border);border-radius:.65rem;background:var(--embed-bg);padding:.55rem .65rem}
.embed-stat dt{order:2;color:var(--embed-muted);font-size:.68rem;font-weight:700;letter-spacing:.03em}
.embed-stat dd{order:1;margin:0;font-size:clamp(1rem,4.5vw,1.35rem);font-weight:900;line-height:1.1}
.embed-stat small{order:3;color:var(--embed-muted);font-size:.65rem}
.embed-summary{margin:0;color:var(--embed-fg);font-size:.84rem;line-height:1.5}
.embed-note{margin:0;color:var(--embed-muted);font-size:.72rem}
.embed-footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.4rem;color:var(--embed-muted);font-size:.68rem}
.embed-footer a{color:var(--embed-accent);font-weight:800;text-decoration:underline;text-underline-offset:2px}
@media (max-width:420px){.embed-footer{flex-direction:column;align-items:flex-start}}
`;

function renderStats(stats: EmbedStat[] | undefined): string {
  if (!stats || stats.length === 0) return '';
  const items = stats
    .map((stat) => {
      const detail = stat.detail ? `<small>${escapeEmbedHtml(stat.detail)}</small>` : '';
      return `<div class="embed-stat"><dt>${escapeEmbedHtml(stat.label)}</dt><dd>${escapeEmbedHtml(stat.value)}</dd>${detail}</div>`;
    })
    .join('');
  return `<dl class="embed-stats">${items}</dl>`;
}

function renderUpdatedAt(updatedAt: string | null | undefined): string {
  if (!updatedAt) return '';
  const parsed = new Date(updatedAt);
  if (Number.isNaN(parsed.getTime())) return '';
  return `<span>Actualizado: ${escapeEmbedHtml(formatDateTimeLabel(parsed))}</span>`;
}

function renderDocumentShell({
  title,
  theme,
  body,
  canonicalUrl,
  brand,
}: {
  title: string;
  theme: EmbedTheme;
  body: string;
  canonicalUrl?: string;
  brand: string;
}): string {
  const canonical = canonicalUrl
    ? `<link rel="canonical" href="${escapeEmbedHtml(canonicalUrl)}">`
    : '';
  const safeTheme = escapeEmbedHtml(normalizeEmbedTheme(theme));
  return [
    '<!doctype html>',
    `<html lang="es" data-theme="${safeTheme}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex, nofollow">',
    `<meta name="generator" content="${escapeEmbedHtml(brand)}">`,
    `<title>${escapeEmbedHtml(title)}</title>`,
    canonical,
    `<style>${EMBED_CSS}</style>`,
    '</head>',
    `<body><main class="embed-shell">${body}</main></body>`,
    '</html>',
  ].join('');
}

export function renderEmbedDocument(
  model: EmbedPageModel,
  options: {
    theme?: EmbedTheme;
    siteUrl?: string;
    brand?: string;
  } = {},
): string {
  const theme = normalizeEmbedTheme(options.theme ?? 'auto');
  const siteUrl = options.siteUrl ?? getSiteUrl();
  const brand = options.brand ?? getBrandName();
  const canonicalUrl = safePublicUrl(siteUrl, model.canonicalPath);
  const eyebrow = model.eyebrow
    ? `<span>${escapeEmbedHtml(model.eyebrow)}</span>`
    : '';
  const badge = model.badge
    ? `<span class="embed-badge">${escapeEmbedHtml(model.badge)}</span>`
    : '';
  const subtitle = model.subtitle
    ? `<p class="embed-subtitle">${escapeEmbedHtml(model.subtitle)}</p>`
    : '';
  const summary = model.summary
    ? `<p class="embed-summary">${escapeEmbedHtml(model.summary)}</p>`
    : '';
  const note = model.note ? `<p class="embed-note">${escapeEmbedHtml(model.note)}</p>` : '';
  const updatedAt = renderUpdatedAt(model.updatedAt);
  const footer = [
    '<footer class="embed-footer">',
    `<a href="${escapeEmbedHtml(canonicalUrl)}" target="_blank" rel="noopener noreferrer">${escapeEmbedHtml(brand)}</a>`,
    '<span>Datos públicos · noindex</span>',
    updatedAt,
    '</footer>',
  ].join('');

  const body = [
    `<article class="embed-card" data-embed-kind="${escapeEmbedHtml(model.kind)}">`,
    `<header>`,
    `<div class="embed-top">${eyebrow}${badge}</div>`,
    `<h1 class="embed-title">${escapeEmbedHtml(model.title)}</h1>`,
    subtitle,
    '</header>',
    renderStats(model.stats),
    summary,
    note,
    footer,
    '</article>',
  ].join('');

  return renderDocumentShell({
    title: model.title,
    theme,
    body,
    canonicalUrl,
    brand,
  });
}

export function renderEmbedNotFoundDocument(theme: EmbedTheme = 'auto'): string {
  return renderDocumentShell({
    title: 'Contenido no disponible',
    theme,
    brand: getBrandName(),
    body: [
      '<article class="embed-card" data-embed-kind="not-found">',
      '<div class="embed-top"><span>Widget no disponible</span></div>',
      '<h1 class="embed-title">No hemos encontrado este contenido público</h1>',
      '<p class="embed-summary">Puede que el enlace no exista o que el dato aún no esté publicado. Visita la web principal para consultar el estado actual.</p>',
      '</article>',
    ].join(''),
  });
}

export function renderEmbedRateLimitedDocument(theme: EmbedTheme = 'auto'): string {
  return renderDocumentShell({
    title: 'Demasiadas solicitudes',
    theme,
    brand: getBrandName(),
    body: [
      '<article class="embed-card" data-embed-kind="rate-limited">',
      '<div class="embed-top"><span>Widget temporalmente limitado</span></div>',
      '<h1 class="embed-title">Demasiadas solicitudes</h1>',
      '<p class="embed-summary">Espera unos segundos y vuelve a cargar el widget.</p>',
      '</article>',
    ].join(''),
  });
}
