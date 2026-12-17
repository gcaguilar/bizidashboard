import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getDistrictsGeojsonUrl, isDistrictCollection, type DistrictCollection } from '@/lib/districts';
import { parseJsonWithGuard } from '@/lib/json';

let districtCollectionCache: DistrictCollection | null = null;
let districtCollectionPromise: Promise<DistrictCollection | null> | null = null;

async function loadDistrictCollectionFromFile(): Promise<DistrictCollection | null> {
  const url = getDistrictsGeojsonUrl();
  if (!url) {
    return null;
  }

  const geoJsonPath = path.join(
    process.cwd(),
    'public',
    url.replace(/^\/+/, '')
  );
  return parseJsonWithGuard(await readFile(geoJsonPath, 'utf8'), isDistrictCollection);
}

export async function fetchDistrictCollection(): Promise<DistrictCollection | null> {
  if (!getDistrictsGeojsonUrl()) {
    return null;
  }

  if (districtCollectionCache) {
    return districtCollectionCache;
  }

  if (!districtCollectionPromise) {
    districtCollectionPromise = loadDistrictCollectionFromFile()
      .then((collection) => {
        districtCollectionCache = collection;
        return collection;
      })
      .catch((error) => {
        districtCollectionPromise = null;
        throw error;
      });
  }

  return districtCollectionPromise;
}
