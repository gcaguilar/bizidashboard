import { Prisma } from '@/generated/prisma/client';

// Cada muestra no crítica separa dos posibles rachas. Ambos contadores
// comparten el orden y se calculan antes de descartar las muestras normales.
export function episodeGroups(source: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`
    SELECT "stationId", "recordedAt", "bikesAvailable", "anchorsFree",
      COUNT(*) FILTER (WHERE "bikesAvailable" > 0) OVER samples AS empty_grp,
      COUNT(*) FILTER (WHERE "anchorsFree" > 0) OVER samples AS full_grp
    FROM (${source}) s
    WINDOW samples AS (
      PARTITION BY "stationId" ORDER BY "recordedAt"
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    )`;
}
