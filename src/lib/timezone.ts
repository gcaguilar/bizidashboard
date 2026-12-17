import { getInstanceTimezone } from './instance-config';

export const TIMEZONE = getInstanceTimezone();

function makeDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
}

function makeOffsetFormatter(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    timeZoneName: "shortOffset",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function makeShortNameFormatter(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    timeZoneName: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type NullableDate = Date | null | undefined;

const isValidDate = (date: Date): boolean => !Number.isNaN(date.getTime());

const padOffset = (value: number): string => String(Math.abs(value)).padStart(2, "0");

const formatOffset = (offsetMinutes: number): string => {
  if (!Number.isFinite(offsetMinutes)) {
    return "";
  }

  const sign = offsetMinutes >= 0 ? "+" : "-";
  const hours = Math.trunc(Math.abs(offsetMinutes) / 60);
  const minutes = Math.abs(offsetMinutes) % 60;

  return `${sign}${padOffset(hours)}:${padOffset(minutes)}`;
};

const parseOffsetMinutes = (value: string): number => {
  const match = value.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);

  if (!match) {
    return Number.NaN;
  }

  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number.parseInt(match[2], 10);
  const minutes = match[3] ? Number.parseInt(match[3], 10) : 0;

  return sign * (hours * 60 + minutes);
};

const getPart = (parts: Intl.DateTimeFormatPart[], type: string): string =>
  parts.find((part) => part.type === type)?.value ?? "";

const formatDateTime = (date: Date, timeZone: string): string => {
  const parts = makeDateTimeFormatter(timeZone).formatToParts(date);
  const year = getPart(parts, "year");
  const month = getPart(parts, "month");
  const day = getPart(parts, "day");
  const hour = getPart(parts, "hour");
  const minute = getPart(parts, "minute");
  const second = getPart(parts, "second");

  if (!year || !month || !day || !hour || !minute || !second) {
    return "";
  }

  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
};

const getOffsetFromFormatter = (date: Date, timeZone: string): number => {
  const parts = makeOffsetFormatter(timeZone).formatToParts(date);
  const tzName = getPart(parts, "timeZoneName");
  return parseOffsetMinutes(tzName);
};

const getShortName = (date: Date, timeZone: string): string => {
  const parts = makeShortNameFormatter(timeZone).formatToParts(date);
  return getPart(parts, "timeZoneName");
};

export function getTimezoneOffset(date: NullableDate, timeZone: string = getInstanceTimezone()): number {
  if (!date || !isValidDate(date)) {
    return Number.NaN;
  }

  return getOffsetFromFormatter(date, timeZone);
}

export function getEuropeMadridOffset(
  date: NullableDate,
  timeZone: string = getInstanceTimezone()
): number {
  return getTimezoneOffset(date, timeZone);
}

export function isDST(date: NullableDate, timeZone: string = getInstanceTimezone()): boolean {
  if (!date || !isValidDate(date)) {
    return false;
  }

  const year = date.getUTCFullYear();
  const januaryOffset = getOffsetFromFormatter(new Date(Date.UTC(year, 0, 1)), timeZone);
  const julyOffset = getOffsetFromFormatter(new Date(Date.UTC(year, 6, 1)), timeZone);
  const standardOffset = Math.min(januaryOffset, julyOffset);

  return getTimezoneOffset(date, timeZone) > standardOffset;
}

export function toUTC(date: NullableDate): Date {
  if (!date || !isValidDate(date)) {
    return new Date(Number.NaN);
  }

  return new Date(date.toISOString());
}

export function toZonedDateTime(
  date: NullableDate,
  timeZone: string = getInstanceTimezone()
): string {
  if (!date || !isValidDate(date)) {
    return "Invalid date";
  }

  const offsetMinutes = getTimezoneOffset(date, timeZone);
  const offset = formatOffset(offsetMinutes);
  const abbreviation = getShortName(date, timeZone);
  const formatted = formatDateTime(date, timeZone);

  if (!formatted) {
    return "Invalid date";
  }

  const offsetSuffix = offset ? ` (${offset})` : "";
  const zoneSuffix = abbreviation ? ` ${abbreviation}` : "";

  return `${formatted}${zoneSuffix}${offsetSuffix}`.trim();
}

export function toEuropeMadrid(
  date: NullableDate,
  timeZone: string = getInstanceTimezone()
): string {
  return toZonedDateTime(date, timeZone);
}
