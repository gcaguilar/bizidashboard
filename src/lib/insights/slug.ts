/** Slug determinista y estable para URLs permanentes de descubrimientos. */

export function slugifyInsightPart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function buildInsightSlug(base: string): string {
  const slug = slugifyInsightPart(base);
  return slug.length > 0 ? slug : 'descubrimiento';
}

export function ensureUniqueSlug(
  base: string,
  used: Set<string>
): string {
  const initial = buildInsightSlug(base);
  if (!used.has(initial)) {
    used.add(initial);
    return initial;
  }

  let suffix = 2;
  while (used.has(`${initial}-${suffix}`)) {
    suffix += 1;
  }
  const unique = `${initial}-${suffix}`;
  used.add(unique);
  return unique;
}
