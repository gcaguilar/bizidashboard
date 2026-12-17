/**
 * Preview local de un slot social: genera las imagenes y muestra el texto, sin
 * subir nada a tmpfiles, sin llamar a Buffer y sin escribir en el SQLite de
 * estado.
 *
 * Uso:
 *   bun scripts/social-preview.ts --slot morning
 *   bun scripts/social-preview.ts --slot weekly --date 2026-10-26 --out .tmp/social
 *   bun scripts/social-preview.ts --day 2026-12-17 --out .tmp/social
 *
 * Por defecto escribe en `.tmp/social` (ignorado por git).
 * Puede necesitar Postgres (lecturas de analitica) y el GeoJSON de distritos.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { getSocialConfig } from '@/lib/social/config';
import {
  getSlotDateKey,
  isValidDateKey,
  SOCIAL_SLOT_SCHEDULE,
  zonedTimeToUtc,
} from '@/lib/social/data';
import { renderSocialContent } from '@/lib/social/render';
import {
  SOCIAL_SLOTS,
  type SocialCarousel,
  type SocialContentMetadata,
  type SocialSlot,
  type SocialStory,
} from '@/lib/social/types';

const USAGE =
  'Uso: bun scripts/social-preview.ts --slot morning|midday|afternoon|feature|weekly|monthly [--date YYYY-MM-DD] [--out DIR] | --day YYYY-MM-DD [--out DIR] (por defecto .tmp/social)';

type PreviewOptions = {
  slot: SocialSlot | null;
  date: string | null;
  day: string | null;
  out: string;
};

type PreviewContent = SocialStory | SocialCarousel;

function readValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`Falta el valor de ${flag}\n${USAGE}`);
  }

  return value;
}

function parseArgs(argv: string[]): PreviewOptions {
  let slot: string | null = null;
  let date: string | null = null;
  let day: string | null = null;
  let out = '.tmp/social';

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    switch (arg) {
      case '--slot':
        slot = readValue(argv, index, '--slot');
        index += 1;
        break;
      case '--date':
        date = readValue(argv, index, '--date');
        index += 1;
        break;
      case '--day':
        day = readValue(argv, index, '--day');
        index += 1;
        break;
      case '--out':
        out = readValue(argv, index, '--out');
        index += 1;
        break;
      case '--help':
      case '-h':
        console.log(USAGE);
        process.exit(0);
        break;
      default:
        throw new Error(`Argumento no reconocido: ${arg}\n${USAGE}`);
    }
  }

  if (slot && day) {
    throw new Error(`--slot y --day no se pueden usar juntos\n${USAGE}`);
  }

  if (date && day) {
    throw new Error(`--date y --day no se pueden usar juntos\n${USAGE}`);
  }

  if (!slot && !day) {
    throw new Error(
      `Indica --slot (${SOCIAL_SLOTS.join(', ')}) o --day YYYY-MM-DD\n${USAGE}`
    );
  }

  if (slot && !SOCIAL_SLOTS.includes(slot as SocialSlot)) {
    throw new Error(`--slot debe ser uno de: ${SOCIAL_SLOTS.join(', ')}\n${USAGE}`);
  }

  if (date && !isValidDateKey(date)) {
    throw new Error(`--date debe tener formato YYYY-MM-DD: ${date}`);
  }

  if (day && !isValidDateKey(day)) {
    throw new Error(`--day debe tener formato YYYY-MM-DD: ${day}`);
  }

  if (!out.trim()) {
    throw new Error('--out no puede estar vacio');
  }

  return {
    slot: slot ? (slot as SocialSlot) : null,
    date,
    day,
    out,
  };
}

/**
 * Los adaptadores se importan de forma dinamica: asi `--help` o un argumento
 * invalido no abren conexion con Postgres. Al construir el slot si se necesita
 * base de datos, tal como documenta el comando.
 */
async function buildPreview(
  slot: SocialSlot,
  now: Date,
  config: ReturnType<typeof getSocialConfig>,
  sameDayContent?: (
    dateKey: string
  ) => Promise<readonly SocialContentMetadata[]>
) {
  const deps = {
    now,
    config,
    ...(sameDayContent ? { sameDayContent } : {}),
  };

  switch (slot) {
    case 'morning':
      return (await import('@/jobs/social/morning')).runMorningSlot(deps);
    case 'midday':
      return (await import('@/jobs/social/midday')).runMiddaySlot(deps);
    case 'afternoon':
      return (await import('@/jobs/social/afternoon')).runAfternoonSlot(deps);
    case 'feature':
      return (await import('@/jobs/social/feature')).runFeatureSlot(deps);
    case 'weekly':
      return (await import('@/jobs/social/weekly')).runWeeklySlot(deps);
    case 'monthly':
      return (await import('@/jobs/social/monthly')).runMonthlySlot(deps);
    default:
      return null;
  }
}

async function writePreview(
  slot: SocialSlot,
  content: PreviewContent,
  out: string
): Promise<string[]> {
  const images = renderSocialContent(content);
  const directory = resolve(out);
  await mkdir(directory, { recursive: true });

  const files: string[] = [];
  for (let index = 0; index < images.length; index += 1) {
    const file = join(directory, `${slot}-${content.dateKey}-${index + 1}.jpg`);
    await writeFile(file, images[index]!);
    files.push(file);
  }

  return files;
}

function printPreview(
  slot: SocialSlot,
  content: PreviewContent,
  files: readonly string[]
): void {
  console.log(`Slot: ${slot}`);
  console.log(`Fecha de estado: ${content.dateKey}`);
  console.log(`Titular: ${content.headline}`);
  console.log(`Caption:\n${content.caption}`);
  console.log(`Alt text:\n${content.altText}`);
  console.log(`Imagenes (${files.length}):`);
  for (const file of files) {
    console.log(`- ${file}`);
  }
}

const DAILY_PREVIEW_SLOTS: readonly SocialSlot[] = [
  'morning',
  'midday',
  'afternoon',
];

async function runSingleSlot(
  options: PreviewOptions & { slot: SocialSlot },
  config: ReturnType<typeof getSocialConfig>
): Promise<void> {
  const schedule = SOCIAL_SLOT_SCHEDULE[options.slot];
  const now = options.date
    ? zonedTimeToUtc(options.date, schedule.hour, schedule.minute, config.timezone)
    : new Date();
  const content = await buildPreview(options.slot, now, config);

  if (!content) {
    console.error(
      `Sin datos suficientes para el slot "${options.slot}" (${getSlotDateKey(
        options.slot,
        now,
        config.timezone
      )}). No se genera preview.`
    );
    process.exitCode = 1;
    return;
  }

  const files = await writePreview(options.slot, content, options.out);
  printPreview(options.slot, content, files);
}

async function runDay(
  options: PreviewOptions & { day: string },
  config: ReturnType<typeof getSocialConfig>
): Promise<void> {
  // Historial simulado del dia: cada slot ve lo que habrian publicado los
  // anteriores, sin tocar SQLite ni subir nada.
  const sameDayHistory = new Map<string, SocialContentMetadata[]>();

  for (const slot of DAILY_PREVIEW_SLOTS) {
    const schedule = SOCIAL_SLOT_SCHEDULE[slot];
    const now = zonedTimeToUtc(
      options.day,
      schedule.hour,
      schedule.minute,
      config.timezone
    );
    const content = await buildPreview(slot, now, config, async (dateKey) => [
      ...(sameDayHistory.get(dateKey) ?? []),
    ]);

    if (!content) {
      console.error(
        `Sin datos suficientes para el slot "${slot}" (${getSlotDateKey(
          slot,
          now,
          config.timezone
        )}). No se genera preview.`
      );
      process.exitCode = 1;
      continue;
    }

    if (content.metadata) {
      const history = sameDayHistory.get(content.dateKey) ?? [];
      history.push(content.metadata);
      sameDayHistory.set(content.dateKey, history);
    }

    const files = await writePreview(slot, content, options.out);
    printPreview(slot, content, files);
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const config = getSocialConfig();

  if (options.day) {
    await runDay({ ...options, day: options.day }, config);
    return;
  }

  if (options.slot) {
    await runSingleSlot({ ...options, slot: options.slot }, config);
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
