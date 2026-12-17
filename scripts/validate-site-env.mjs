const appUrl = process.env.APP_URL?.trim() ?? '';
const robotsBaseUrl = process.env.ROBOTS_BASE_URL?.trim() ?? '';
const city = (process.env.CITY ?? 'zaragoza').trim().toLowerCase();

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function assertValid(name, value) {
  if (!value) {
    throw new Error(`${name} is required in CI to avoid canonical/robots fallback URLs.`);
  }
  if (!isValidHttpUrl(value)) {
    throw new Error(`${name} must be a valid absolute HTTP(S) URL.`);
  }
  if (value.includes('localhost')) {
    throw new Error(`${name} must not contain localhost in CI.`);
  }
}

try {
  assertValid('APP_URL', appUrl);
  assertValid('ROBOTS_BASE_URL', robotsBaseUrl);
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(city)) {
    throw new Error('CITY must be a lowercase PostgreSQL identifier.');
  }
  if (process.env.TIMEZONE?.trim()) {
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: process.env.TIMEZONE.trim() }).format(new Date());
    } catch {
      throw new Error(`TIMEZONE is not a valid IANA timezone: ${process.env.TIMEZONE}`);
    }
  }
  for (const [key, min, max] of [['MAP_CENTER_LAT', -90, 90], ['MAP_CENTER_LNG', -180, 180], ['MAP_ZOOM', 0, 22]]) {
    const raw = process.env[key]?.trim();
    if (raw) {
      const value = Number(raw);
      if (!Number.isFinite(value) || value < min || value > max) {
        throw new Error(`${key} must be a number between ${min} and ${max}.`);
      }
    }
  }
  console.log(
    JSON.stringify(
      {
        ok: true,
        appUrl,
        robotsBaseUrl,
        city,
      },
      null,
      2
    )
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
