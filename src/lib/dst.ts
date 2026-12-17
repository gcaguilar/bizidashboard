import { getInstanceTimezone } from './instance-config';
import { getTimezoneOffset } from './timezone';

type LocalParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
};

const isValidDate = (date: Date): boolean => !Number.isNaN(date.getTime());

const lastSundayOfMonth = (year: number, monthIndex: number): number => {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0));
  const dayOfWeek = lastDay.getUTCDay();
  return lastDay.getUTCDate() - dayOfWeek;
};

const getLocalParts = (date: Date): LocalParts => ({
  year: date.getUTCFullYear(),
  month: date.getUTCMonth() + 1,
  day: date.getUTCDate(),
  hour: date.getUTCHours(),
  minute: date.getUTCMinutes(),
  second: date.getUTCSeconds(),
  millisecond: date.getUTCMilliseconds(),
});

function makeFormatter(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
}

const getZonedParts = (date: Date, timeZone: string): LocalParts => {
  const parts = makeFormatter(timeZone).formatToParts(date);
  const getValue = (type: string): number =>
    Number.parseInt(parts.find((part) => part.type === type)?.value ?? '0', 10);

  return {
    year: getValue('year'),
    month: getValue('month'),
    day: getValue('day'),
    hour: getValue('hour'),
    minute: getValue('minute'),
    second: getValue('second'),
    millisecond: 0,
  };
};

const partsMatch = (a: LocalParts, b: LocalParts): boolean =>
  a.year === b.year &&
  a.month === b.month &&
  a.day === b.day &&
  a.hour === b.hour &&
  a.minute === b.minute &&
  a.second === b.second;

const candidateFromLocal = (parts: LocalParts, offsetMinutes: number): Date =>
  new Date(
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      parts.millisecond
    ) -
      offsetMinutes * 60 * 1000
  );

function getCandidateOffsets(year: number, timeZone: string): number[] {
  const offsets = new Set<number>();
  for (let month = 0; month < 12; month += 1) {
    const sampleDate = new Date(Date.UTC(year, month, 15, 12, 0, 0));
    const offset = getTimezoneOffset(sampleDate, timeZone);
    if (Number.isFinite(offset)) {
      offsets.add(offset);
    }
  }
  if (offsets.size === 0) {
    const offset = getTimezoneOffset(new Date(Date.UTC(year, 0, 15, 12, 0, 0)), timeZone);
    if (Number.isFinite(offset)) {
      offsets.add(offset);
    }
  }
  return Array.from(offsets).sort((left, right) => right - left);
}

const findMatchingCandidates = (parts: LocalParts, timeZone: string): Date[] => {
  const candidates = getCandidateOffsets(parts.year, timeZone).map((offset) =>
    candidateFromLocal(parts, offset)
  );
  return candidates.filter((candidate) => partsMatch(getZonedParts(candidate, timeZone), parts));
};

export function getDSTTransitions(
  year: number,
  timeZone: string = getInstanceTimezone()
): { spring: Date; fall: Date } {
  if (timeZone === 'Europe/Madrid' || timeZone === 'Europe/Berlin' || timeZone === 'Europe/Paris') {
    const springDay = lastSundayOfMonth(year, 2);
    const fallDay = lastSundayOfMonth(year, 9);

    return {
      spring: new Date(Date.UTC(year, 2, springDay, 1, 0, 0, 0)),
      fall: new Date(Date.UTC(year, 9, fallDay, 1, 0, 0, 0)),
    };
  }

  // Generic scan for zones with DST: find first instant of each offset change.
  const transitions: Date[] = [];
  let previousOffset = getTimezoneOffset(new Date(Date.UTC(year, 0, 1, 0, 0, 0)), timeZone);
  const end = Date.UTC(year + 1, 0, 1, 0, 0, 0);
  for (let cursor = Date.UTC(year, 0, 1, 6, 0, 0); cursor < end; cursor += 6 * 60 * 60 * 1000) {
    const offset = getTimezoneOffset(new Date(cursor), timeZone);
    if (offset !== previousOffset) {
      let low = cursor - 6 * 60 * 60 * 1000;
      let high = cursor;
      while (high - low > 1000) {
        const mid = Math.floor((low + high) / 2);
        if (getTimezoneOffset(new Date(mid), timeZone) === previousOffset) {
          low = mid;
        } else {
          high = mid;
        }
      }
      transitions.push(new Date(high));
      previousOffset = offset;
    }
  }

  if (transitions.length >= 2) {
    return { spring: transitions[0], fall: transitions[1] };
  }
  return {
    spring: new Date(Date.UTC(year, 2, 31, 1, 0, 0, 0)),
    fall: new Date(Date.UTC(year, 9, 31, 1, 0, 0, 0)),
  };
}

export function isMissingHour(date: Date, timeZone: string = getInstanceTimezone()): boolean {
  if (!isValidDate(date)) {
    return false;
  }

  const parts = getLocalParts(date);
  const candidates = findMatchingCandidates(parts, timeZone);

  return candidates.length === 0;
}

export function isAmbiguousHour(date: Date, timeZone: string = getInstanceTimezone()): boolean {
  if (!isValidDate(date)) {
    return false;
  }

  const parts = getLocalParts(date);
  const candidates = findMatchingCandidates(parts, timeZone);

  return candidates.length > 1;
}

export function normalizeForStorage(date: Date, timeZone: string = getInstanceTimezone()): Date {
  if (!isValidDate(date)) {
    return new Date(Number.NaN);
  }

  const parts = getLocalParts(date);
  const candidates = findMatchingCandidates(parts, timeZone);

  if (candidates.length === 1) {
    return candidates[0];
  }

  if (candidates.length > 1) {
    // First occurrence of an ambiguous local time uses the larger offset.
    return [...candidates].sort((left, right) => left.getTime() - right.getTime())[0];
  }

  const offsets = getCandidateOffsets(parts.year, timeZone);
  const largerOffset = offsets[0] ?? 0;
  const adjustedParts: LocalParts = {
    ...parts,
    hour: 3,
    minute: 0,
    second: 0,
    millisecond: 0,
  };

  return candidateFromLocal(adjustedParts, largerOffset);
}
