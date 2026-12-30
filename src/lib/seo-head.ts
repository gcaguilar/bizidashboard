import {
  DEFAULT_SOCIAL_IMAGE_HEIGHT,
  DEFAULT_SOCIAL_IMAGE_WIDTH,
  getSiteUrl,
  getBrandName,
  getCityName,
  getOgImagePath,
} from '@/lib/site';
import { DEFAULT_LOCALE, OG_LOCALE, type Locale } from '@/lib/i18n/locales';
import { buildLocaleAlternates, buildOgLocaleMeta, localizedUrl } from '@/lib/i18n/seo';

type MetaEntry = Record<string, string>;

export type SeoHeadOptions = {
  title: string;
  description: string;
  /** Ruta absoluta dentro del sitio, p. ej. '/dashboard'. Se usa para canonical y og:url; si se omite, no se emiten. */
  path?: string;
  /** Título específico para redes; por defecto el mismo `title`. */
  socialTitle?: string;
  /** Descripción específica para redes; por defecto la misma `description`. */
  socialDescription?: string;
  /** Valor del meta robots; por defecto indexable con previews ampliadas. */
  robots?: string;
  /** Metas adicionales específicos de la página (keywords, article:*, …). */
  extraMeta?: MetaEntry[];
  /** Ruta de la imagen para compartir; por defecto usa la imagen social del sitio. */
  socialImagePath?: string;
  /** Idioma de la página (por defecto español). Ver docs/i18n/english-version.md. */
  locale?: Locale;
  /** Tipo Open Graph de la página (`website` por defecto; `article` para guías o análisis). */
  ogType?: 'website' | 'article';
};

export const DEFAULT_ROBOTS =
  'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

/**
 * Bloque `head()` estándar para rutas TanStack: title + description + canonical
 * + Open Graph + Twitter card, con la URL canónica resuelta desde `path`.
 */
export function buildSeoHead({
  title,
  description,
  path,
  socialTitle,
  socialDescription,
  robots = DEFAULT_ROBOTS,
  extraMeta = [],
  socialImagePath = getOgImagePath(),
  locale = DEFAULT_LOCALE,
  ogType = 'website',
}: SeoHeadOptions): {
  meta: MetaEntry[];
  links: Array<{ rel: string; href: string; hreflang?: string }>;
  title: string;
} {
  const url = path ? localizedUrl(path, locale) : null;
  const brand = getBrandName();
  const city = getCityName();
  const socialImageUrl = `${getSiteUrl()}${socialImagePath}`;
  const resolvedSocialTitle = socialTitle ?? title;
  const resolvedSocialDescription = socialDescription ?? description;

  return {
    meta: [
      { title },
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'description', content: description },
      { property: 'og:title', content: resolvedSocialTitle },
      { property: 'og:description', content: resolvedSocialDescription },
      { property: 'og:type', content: ogType },
      { property: 'og:site_name', content: brand },
      ...(path ? buildOgLocaleMeta(path, locale) : [{ property: 'og:locale', content: OG_LOCALE[locale] }]),
      { property: 'og:image', content: socialImageUrl },
      { property: 'og:image:type', content: 'image/png' },
      { property: 'og:image:width', content: String(DEFAULT_SOCIAL_IMAGE_WIDTH) },
      { property: 'og:image:height', content: String(DEFAULT_SOCIAL_IMAGE_HEIGHT) },
      { property: 'og:image:alt', content: `${brand} · ${city}` },
      ...(url ? [{ property: 'og:url', content: url }] : []),
      { name: 'robots', content: robots },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:image', content: socialImageUrl },
      { name: 'twitter:image:alt', content: `${brand} · ${city}` },
      { name: 'twitter:title', content: resolvedSocialTitle },
      { name: 'twitter:description', content: resolvedSocialDescription },
      ...extraMeta,
    ],
    links: url && path ? [{ rel: 'canonical', href: url }, ...buildLocaleAlternates(path)] : [],
    title,
  };
}
