import { z } from 'zod';
import { withCache } from './cache/cache';
import { getInstanceConfig } from './instance-config';
import { pressCalendar, type Period } from './press';

const city = 'https://www.zaragoza.es/sede/servicio/cultura/evento';
const programUrl = `${city}/programa-list.json?q=id==1972&fl=id,title,description,lastUpdated`;
const holidayUrl = (year: number) => `https://date.nager.at/api/v3/PublicHolidays/${year}/ES`;
const feeds = [
  ['Ferias y fiestas', 'category.id==22'],
  ['Deporte', 'category.id==25;type==*competici*'],
  ['Música', 'category.id==16;type==*competici*'],
  ['Festival musical', 'category.id==16;type==Festivales'],
] as const;
const agendaUrl = (year: number, query: string) =>
  `${city}/list.json?all=true&rows=500&fl=id,title,startDate,endDate,type&q=${query};startDate=ge=${year}-01-01;startDate=lt=${year + 1}-01-01`;
const espnUrl = (season: number) =>
  `https://site.api.espn.com/apis/site/v2/sports/soccer/esp.2/teams/91/schedule?season=${season}`;

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) => Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value),
  );

export function aragonHolidays(year: number, input: unknown): Period[] {
  const rows = z
    .array(
      z.object({
        date,
        localName: z.string().min(1),
        countryCode: z.literal('ES'),
        global: z.boolean(),
        counties: z.array(z.string()).nullable(),
        types: z.array(z.string()),
      }),
    )
    .parse(input);
  return rows
    .filter(
      (r) =>
        r.date.startsWith(`${year}-`) &&
        r.types.includes('Public') &&
        (r.global || r.counties?.includes('ES-AR')),
    )
    .map((r) => ({
      from: r.date,
      to: r.date,
      category: 'Festivo',
      label: r.localName,
      source: `Nager.Date · ${r.global ? 'España' : 'Aragón'}`,
      url: holidayUrl(year),
    }));
}

export function municipalAgenda(year: number, input: unknown, category: string): Period[] {
  const { result, totalCount } = z
    .object({ totalCount: z.number(), result: z.array(z.unknown()).default([]) })
    .parse(input);
  if (result.length !== totalCount) throw new Error('Agenda municipal incompleta');
  return result.flatMap((row) => {
    const parsed = z
      .object({
        id: z.number().int().positive(),
        title: z.string().trim().min(1),
        startDate: z.string(),
        endDate: z.string(),
      })
      .safeParse(row);
    if (!parsed.success) return [];
    const { id, title, startDate, endDate } = parsed.data;
    const from = startDate.slice(0, 10);
    const to = endDate.slice(0, 10);
    if (
      !date.safeParse(from).success ||
      !date.safeParse(to).success ||
      from > to ||
      !from.startsWith(`${year}-`)
    )
      return [];
    return [
      {
        from,
        to,
        label: title,
        category,
        source: 'Agenda del Ayuntamiento de Zaragoza',
        url: `${city}/${id}`,
        contextual: true,
      },
    ];
  });
}

export function homeMatches(input: unknown): Period[] {
  const schedule = z
    .object({
      events: z.array(
        z.object({
          id: z.string().regex(/^\d+$/),
          date: z.string(),
          competitions: z.array(
            z.object({
              status: z.object({ type: z.object({ completed: z.boolean() }) }),
              competitors: z.array(
                z.object({
                  homeAway: z.string(),
                  team: z.object({ id: z.string(), displayName: z.string() }),
                }),
              ),
            }),
          ),
        }),
      ),
    })
    .parse(input);
  const madrid = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' });
  return schedule.events.flatMap((event) => {
    const game = event.competitions[0];
    if (!game?.status.type.completed || !Number.isFinite(Date.parse(event.date))) return [];
    const home = game.competitors.find((team) => team.homeAway === 'home');
    const away = game.competitors.find((team) => team.homeAway === 'away');
    if (home?.team.id !== '91' || !away) return [];
    const from = madrid.format(new Date(event.date));
    return [
      {
        from,
        to: from,
        label: `Real Zaragoza – ${away.team.displayName}`,
        category: 'Partido',
        source: 'ESPN · Segunda División',
        url: `https://www.espn.com/soccer/match/_/gameId/${event.id}`,
      },
    ];
  });
}

// El programa municipal reutiliza el ID. inicioDestacado y finDestacado son
// fechas de promoción, no las de celebración. Solo se acepta un intervalo explícito.
export function pilarProgram(input: unknown): Period | null {
  const { result } = z
    .object({
      result: z.array(
        z.object({
          id: z.number(),
          title: z.string(),
          description: z.string(),
        }),
      ),
    })
    .parse(input);
  const program = result.find((r) => r.id === 1972 && r.title === 'Fiestas del Pilar');
  const text = program?.description
    .replace(/<[^>]*>|&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const match = text?.match(
    /^Del (\d{1,2}) al (\d{1,2}) de (\p{L}+) se celebran las Fiestas del Pilar (\d{4})\b/iu,
  );
  if (!match) return null;
  const [, first, last, month, year] = match;
  const fmt = new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' });
  const index = Array.from({ length: 12 }, (_, i) => fmt.format(Date.UTC(2000, i, 1))).indexOf(
    month.toLowerCase(),
  );
  if (index < 0) return null;
  const prefix = `${year}-${String(index + 1).padStart(2, '0')}-`;
  const from = prefix + first.padStart(2, '0');
  const to = prefix + last.padStart(2, '0');
  if (!date.safeParse(from).success || !date.safeParse(to).success || from > to) return null;
  return {
    from,
    to,
    label: 'Pilar',
    category: 'Especial',
    source: 'Programa del Ayuntamiento de Zaragoza',
    url: programUrl,
  };
}

async function load<T>(key: string, url: string, parse: (data: unknown) => T) {
  return withCache(`press:calendar:v1:${key}`, 21600, async () => {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'BiziDashboard/1.0 (public event calendar)', Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parse(await response.json());
  }).catch(() => null);
}

export async function loadPressCalendar(year: number) {
  const config = getInstanceConfig();
  const local = config.id === 'zaragoza';
  const base = pressCalendar(year, config.serviceCalendar, local);
  if (!local) return { events: base, unavailable: [] as string[] };
  const [holidays, agendas, program, seasons] = await Promise.all([
    load(`holidays:${year}`, holidayUrl(year), (data) => aragonHolidays(year, data)),
    Promise.all(
      feeds.map(([category, query]) =>
        load(`agenda:${year}:${category}`, agendaUrl(year, query), (data) =>
          municipalAgenda(year, data, category),
        ),
      ),
    ),
    load('pilar', programUrl, pilarProgram),
    Promise.all([year - 1, year].map((season) => load(`espn:${season}`, espnUrl(season), homeMatches))),
  ]);
  const matches = seasons.flatMap((s) => s ?? []).filter((m) => m.from.startsWith(`${year}-`));
  const edition = program?.from.startsWith(`${year}-`) ? program : null;
  const events = base.filter((e) => {
    if (edition && e.label === 'Pilar' && e.category === 'Especial') return false;
    if (e.source.startsWith('Football-Data') && matches.some((m) => m.from === e.from)) return false;
    if (
      e.category === 'Festivo' &&
      e.source === 'Calendario del servicio' &&
      holidays?.some((h) => h.from === e.from)
    )
      return false;
    return true;
  });
  events.push(...(holidays ?? []), ...matches);
  const seen = new Set<string>();
  for (const event of agendas.flatMap((a) => a ?? [])) {
    if (event.url && !seen.has(event.url)) {
      seen.add(event.url);
      events.push(event);
    }
  }
  if (edition) events.push(edition);
  const unavailable: string[] = [];
  if (!holidays?.length) unavailable.push('Festivos de Nager.Date');
  agendas.forEach((agenda, index) => {
    if (!agenda) unavailable.push(`Agenda municipal · ${feeds[index][0]}`);
  });
  if (seasons.some((s) => !s)) unavailable.push('ESPN · Segunda División');
  if (!program) unavailable.push('Programa municipal del Pilar');
  return { events: events.sort((a, b) => a.from.localeCompare(b.from)), unavailable };
}
