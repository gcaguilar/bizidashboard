import { AlertType, DayType, type PrismaClient } from '@/generated/prisma/client';
import { createPostgresPrismaClient } from '../src/lib/prisma-client';
import { fetchQaStationsCsv, type QaCsvStation } from './qa-stations-csv';

const POLL_INTERVAL_MINUTES = 5;
const POLLS_LAST_24_HOURS = (24 * 60) / POLL_INTERVAL_MINUTES;
const HISTORY_DAYS = 45;
const CREATE_BATCH_SIZE = 1000;

type SeedStation = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  capacity: number;
  usageBias: number;
};

const FALLBACK_STATIONS: SeedStation[] = [
  {
    id: '101',
    name: 'Plaza de Espana',
    lat: 41.6488,
    lon: -0.8891,
    capacity: 24,
    usageBias: 0.62,
  },
  {
    id: '102',
    name: 'Paraninfo',
    lat: 41.6464,
    lon: -0.8872,
    capacity: 20,
    usageBias: 0.48,
  },
  {
    id: '103',
    name: 'Plaza San Francisco',
    lat: 41.6394,
    lon: -0.9003,
    capacity: 18,
    usageBias: 0.56,
  },
];

function assertDatabaseUrl(): void {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL es obligatorio para seed-qa-db.');
  }
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function roundToFiveMinutes(date: Date): Date {
  const rounded = new Date(date);
  rounded.setUTCSeconds(0, 0);
  rounded.setUTCMinutes(
    Math.floor(rounded.getUTCMinutes() / POLL_INTERVAL_MINUTES) * POLL_INTERVAL_MINUTES
  );
  return rounded;
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60_000);
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function buildStatusRows(
  latestPollAt: Date,
  stations: SeedStation[],
  csvStations: QaCsvStation[] | null
) {
  const rows: Array<{
    stationId: string;
    bikesAvailable: number;
    anchorsFree: number;
    recordedAt: Date;
  }> = [];

  const realKeys = new Set(
    (csvStations ?? []).map((station) => `${station.id}:${station.recordedAt.getTime()}`)
  );
  const lastSyntheticPoll = csvStations ? 1 : 0;

  for (let pollIndex = POLLS_LAST_24_HOURS - 1; pollIndex >= lastSyntheticPoll; pollIndex -= 1) {
    const recordedAt = addMinutes(
      latestPollAt,
      -(pollIndex * POLL_INTERVAL_MINUTES)
    );

    stations.forEach((station, stationIndex) => {
      const phase = pollIndex + stationIndex * 9;
      const bikesAvailable = clamp(
        Math.round(
          station.capacity * (station.usageBias + Math.sin(phase / 7) * 0.14 + Math.cos(phase / 19) * 0.06)
        ),
        1,
        station.capacity - 1
      );

      if (realKeys.has(`${station.id}:${recordedAt.getTime()}`)) {
        return;
      }
      rows.push({
        stationId: station.id,
        bikesAvailable,
        anchorsFree: station.capacity - bikesAvailable,
        recordedAt,
      });
    });
  }

  for (const station of csvStations ?? []) {
    rows.push({
      stationId: station.id,
      bikesAvailable: station.bikesAvailable,
      anchorsFree: station.anchorsFree,
      recordedAt: station.recordedAt,
    });
  }

  return rows;
}

function buildHourlyRows(latestPollAt: Date, stations: SeedStation[]) {
  const rows: Array<{
    stationId: string;
    bucketStart: Date;
    bikesMin: number;
    bikesMax: number;
    bikesAvg: number;
    anchorsMin: number;
    anchorsMax: number;
    anchorsAvg: number;
    occupancyAvg: number;
    sampleCount: number;
  }> = [];

  const startDay = startOfUtcDay(addDays(latestPollAt, -(HISTORY_DAYS - 1)));

  for (let dayOffset = 0; dayOffset < HISTORY_DAYS; dayOffset += 1) {
    for (let hour = 0; hour < 24; hour += 1) {
      const bucketStart = addMinutes(addDays(startDay, dayOffset), hour * 60);

      stations.forEach((station, stationIndex) => {
        const hourWave = Math.sin((hour / 24) * Math.PI * 2);
        const commuteWave = Math.cos(((hour + 3) / 24) * Math.PI * 2) * 0.08;
        const trend = Math.cos((dayOffset + stationIndex) / 6) * 0.04;
        const occupancyAvg = clamp(
          station.usageBias + hourWave * 0.16 + commuteWave + trend,
          0.16,
          0.88
        );
        const bikesAvg = Number((station.capacity * occupancyAvg).toFixed(2));
        const bikesMin = clamp(Math.floor(bikesAvg - 2), 0, station.capacity);
        const bikesMax = clamp(Math.ceil(bikesAvg + 2), bikesMin, station.capacity);
        const anchorsAvg = Number((station.capacity - bikesAvg).toFixed(2));
        const anchorsMin = clamp(
          Math.floor(station.capacity - bikesMax),
          0,
          station.capacity
        );
        const anchorsMax = clamp(
          Math.ceil(station.capacity - bikesMin),
          anchorsMin,
          station.capacity
        );

        rows.push({
          stationId: station.id,
          bucketStart,
          bikesMin,
          bikesMax,
          bikesAvg,
          anchorsMin,
          anchorsMax,
          anchorsAvg,
          occupancyAvg: Number(occupancyAvg.toFixed(4)),
          sampleCount: 12,
        });
      });
    }
  }

  return rows;
}

function buildDailyRows(latestPollAt: Date, stations: SeedStation[]) {
  const rows: Array<{
    stationId: string;
    bucketDate: Date;
    bikesMin: number;
    bikesMax: number;
    bikesAvg: number;
    anchorsMin: number;
    anchorsMax: number;
    anchorsAvg: number;
    occupancyAvg: number;
    sampleCount: number;
  }> = [];

  const startDay = startOfUtcDay(addDays(latestPollAt, -(HISTORY_DAYS - 1)));

  for (let dayOffset = 0; dayOffset < HISTORY_DAYS; dayOffset += 1) {
    const bucketDate = addDays(startDay, dayOffset);

    stations.forEach((station, stationIndex) => {
      const trend = Math.cos((dayOffset + stationIndex) / 5) * 0.05;
      const occupancyAvg = clamp(station.usageBias + trend, 0.18, 0.84);
      const bikesAvg = Number((station.capacity * occupancyAvg).toFixed(2));
      const bikesMin = clamp(Math.floor(bikesAvg - 4), 0, station.capacity);
      const bikesMax = clamp(Math.ceil(bikesAvg + 4), bikesMin, station.capacity);
      const anchorsAvg = Number((station.capacity - bikesAvg).toFixed(2));
      const anchorsMin = clamp(
        Math.floor(station.capacity - bikesMax),
        0,
        station.capacity
      );
      const anchorsMax = clamp(
        Math.ceil(station.capacity - bikesMin),
        anchorsMin,
        station.capacity
      );

      rows.push({
        stationId: station.id,
        bucketDate,
        bikesMin,
        bikesMax,
        bikesAvg,
        anchorsMin,
        anchorsMax,
        anchorsAvg,
        occupancyAvg: Number(occupancyAvg.toFixed(4)),
        sampleCount: 24 * 12,
      });
    });
  }

  return rows;
}

function buildRankingRows(latestPollAt: Date, stations: SeedStation[]) {
  const windowStart = addDays(latestPollAt, -7);
  const windowEnd = latestPollAt;

  return stations.map((station, stationIndex) => ({
    stationId: station.id,
    turnoverScore: Number((12 + stationIndex * 1.7 + station.usageBias * 10).toFixed(2)),
    emptyHours: stationIndex,
    fullHours: stationIndex + 1,
    totalHours: 24 * 7,
    windowStart,
    windowEnd,
  }));
}

function buildPatternRows(stations: SeedStation[]) {
  const rows: Array<{
    stationId: string;
    dayType: DayType;
    hour: number;
    bikesAvg: number;
    anchorsAvg: number;
    occupancyAvg: number;
    sampleCount: number;
  }> = [];

  stations.forEach((station, stationIndex) => {
    [DayType.WEEKDAY, DayType.WEEKEND].forEach((dayType) => {
      for (let hour = 0; hour < 24; hour += 1) {
        const modifier = dayType === DayType.WEEKEND ? -0.04 : 0.04;
        const occupancyAvg = clamp(
          station.usageBias + Math.sin((hour / 24) * Math.PI * 2) * 0.14 + modifier,
          0.15,
          0.9
        );

        rows.push({
          stationId: station.id,
          dayType,
          hour,
          bikesAvg: Number((station.capacity * occupancyAvg).toFixed(2)),
          anchorsAvg: Number((station.capacity * (1 - occupancyAvg)).toFixed(2)),
          occupancyAvg: Number(occupancyAvg.toFixed(4)),
          sampleCount: dayType === DayType.WEEKEND ? 16 : 32 + stationIndex * 2,
        });
      }
    });
  });

  return rows;
}

function buildHeatmapRows(stations: SeedStation[]) {
  const rows: Array<{
    stationId: string;
    dayOfWeek: number;
    hour: number;
    bikesAvg: number;
    anchorsAvg: number;
    occupancyAvg: number;
    sampleCount: number;
  }> = [];

  stations.forEach((station) => {
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek += 1) {
      for (let hour = 0; hour < 24; hour += 1) {
        const weekendModifier = dayOfWeek === 0 || dayOfWeek === 6 ? -0.05 : 0.03;
        const occupancyAvg = clamp(
          station.usageBias +
            Math.sin((hour / 24) * Math.PI * 2) * 0.12 +
            weekendModifier,
          0.15,
          0.9
        );

        rows.push({
          stationId: station.id,
          dayOfWeek,
          hour,
          bikesAvg: Number((station.capacity * occupancyAvg).toFixed(2)),
          anchorsAvg: Number((station.capacity * (1 - occupancyAvg)).toFixed(2)),
          occupancyAvg: Number(occupancyAvg.toFixed(4)),
          sampleCount: 10 + dayOfWeek,
        });
      }
    }
  });

  return rows;
}

function buildAlertRows(latestPollAt: Date, stations: SeedStation[]) {
  const first = stations[1] ?? stations[0]!;
  const second = stations[2] ?? first;
  return [
    {
      stationId: first.id,
      alertType: AlertType.LOW_BIKES,
      severity: 2,
      metricValue: 1.5,
      windowHours: 6,
      generatedAt: addMinutes(latestPollAt, -10),
      isActive: true,
    },
    {
      stationId: second.id,
      alertType: AlertType.LOW_ANCHORS,
      severity: 1,
      metricValue: 2.5,
      windowHours: 12,
      generatedAt: addMinutes(latestPollAt, -20),
      isActive: true,
    },
  ];
}

async function createInBatches<T>(
  rows: T[],
  insert: (batch: T[]) => Promise<unknown>
): Promise<void> {
  for (let index = 0; index < rows.length; index += CREATE_BATCH_SIZE) {
    const batch = rows.slice(index, index + CREATE_BATCH_SIZE);
    await insert(batch);
  }
}

async function resetDatabase(prisma: PrismaClient) {
  const tables = [
    prisma.stationAlert.deleteMany(),
    prisma.stationHeatmapCell.deleteMany(),
    prisma.stationPattern.deleteMany(),
    prisma.stationRanking.deleteMany(),
    prisma.dailyStationStat.deleteMany(),
    prisma.hourlyStationStat.deleteMany(),
    prisma.stationStatus.deleteMany(),
    prisma.station.deleteMany(),
    prisma.analyticsWatermark.deleteMany(),
    prisma.mobilityBriefingCache.deleteMany(),
  ];
  await prisma.$transaction(tables, { timeout: 60_000 });
}

async function main() {
  assertDatabaseUrl();
  const prisma = await createPostgresPrismaClient();

  try {
    const useLiveCsv = process.argv.includes('--live-csv');
    const csvData = useLiveCsv ? await fetchQaStationsCsv() : null;
    const stations: SeedStation[] = csvData
      ? csvData.stations.map((station) => ({
          id: station.id,
          name: station.name,
          lat: station.lat,
          lon: station.lon,
          capacity: station.capacity,
          usageBias: clamp((station.bikesAvailable + 0.5) / station.capacity, 0.15, 0.85),
        }))
      : FALLBACK_STATIONS;
    const csvStations = csvData?.stations ?? null;
    const latestPollAt = csvStations
      ? new Date(Math.max(...csvStations.map((station) => station.recordedAt.getTime())))
      : roundToFiveMinutes(new Date());
    const seededAt = new Date();
    const statusRows = buildStatusRows(latestPollAt, stations, csvStations);
    const hourlyRows = buildHourlyRows(latestPollAt, stations);
    const dailyRows = buildDailyRows(latestPollAt, stations);
    const rankingRows = buildRankingRows(latestPollAt, stations);
    const patternRows = buildPatternRows(stations);
    const heatmapRows = buildHeatmapRows(stations);
    const alertRows = buildAlertRows(latestPollAt, stations);

    console.log('[seed-qa-db] Resetting QA schema');
    await resetDatabase(prisma);

    console.log('[seed-qa-db] Creating stations');
    await prisma.station.createMany({
      data: stations.map((station) => ({
        id: station.id,
        name: station.name,
        lat: station.lat,
        lon: station.lon,
        capacity: station.capacity,
        isActive: true,
        updatedAt: seededAt,
      })),
    });

    console.log('[seed-qa-db] Creating status snapshots');
    await createInBatches(statusRows, (batch) =>
      prisma.stationStatus.createMany({ data: batch })
    );
    console.log('[seed-qa-db] Creating hourly aggregates');
    await createInBatches(hourlyRows, (batch) =>
      prisma.hourlyStationStat.createMany({
        data: batch.map((row) => ({
          ...row,
          updatedAt: seededAt,
        })),
      })
    );
    console.log('[seed-qa-db] Creating daily aggregates');
    await createInBatches(dailyRows, (batch) =>
      prisma.dailyStationStat.createMany({
        data: batch.map((row) => ({
          ...row,
          updatedAt: seededAt,
        })),
      })
    );
    console.log('[seed-qa-db] Creating rankings, patterns, heatmap and alerts');
    await prisma.stationRanking.createMany({
      data: rankingRows.map((row) => ({
        ...row,
        updatedAt: seededAt,
      })),
    });
    await createInBatches(patternRows, (batch) =>
      prisma.stationPattern.createMany({ data: batch })
    );
    await createInBatches(heatmapRows, (batch) =>
      prisma.stationHeatmapCell.createMany({ data: batch })
    );
    await prisma.stationAlert.createMany({ data: alertRows });
    console.log('[seed-qa-db] Creating analytics watermarks');
    await prisma.analyticsWatermark.createMany({
      data: [
        { name: 'hourly', lastAggregatedAt: latestPollAt, updatedAt: seededAt },
        { name: 'daily', lastAggregatedAt: latestPollAt, updatedAt: seededAt },
      ],
    });

    console.log(
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          latestPollAt: latestPollAt.toISOString(),
          source: csvData ? csvData.url : 'synthetic',
          counts: {
            stations: stations.length,
            station_status_rows: statusRows.length,
            hourly_rows: hourlyRows.length,
            daily_rows: dailyRows.length,
            ranking_rows: rankingRows.length,
            pattern_rows: patternRows.length,
            heatmap_rows: heatmapRows.length,
            alert_rows: alertRows.length,
          },
        },
        null,
        2
      )
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
