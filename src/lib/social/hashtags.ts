/** Hashtag normalization for the social publisher. */

function hashtagSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .replace(/[^a-zA-Z0-9]+/gu, '')
    .trim();
}

export function buildDefaultHashtags(config: {
  cityName: string;
  systemName: string;
}): string[] {
  const city = hashtagSlug(config.cityName);
  const system = hashtagSlug(config.systemName);
  const tags = [
    '#MovilidadSostenible',
    '#Bicicleta',
    '#DatosAbiertos',
    city ? `#${city}` : '',
    system ? `#${system}` : '',
  ].filter(Boolean);
  return Array.from(new Set(tags)).slice(0, 5);
}

export function parseHashtags(
  rawValue: string | undefined,
  fallback: readonly string[]
): readonly string[] {
  const raw = rawValue?.trim();
  if (!raw) {
    return fallback;
  }
  const tags = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => (entry.startsWith('#') ? entry : `#${entry}`));
  return tags.length > 0 ? Array.from(new Set(tags)).slice(0, 5) : fallback;
}
