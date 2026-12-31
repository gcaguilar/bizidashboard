import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QA_STATIONS_CSV_URL,
  parseQaStationsCsv,
  qaStationsCsvUrl,
} from '../scripts/qa-stations-csv';

const HEADER =
  '"stationId","stationName","lat","lon","capacity","bikesAvailable","anchorsFree","recordedAt"';

describe('QA stations CSV', () => {
  it('parses the station snapshot CSV including quoted names and commas', () => {
    const csv = `${HEADER}\n` +
      `"2","1-Palacio Congresos, Zaragoza","41.669943","-0.903698","19","0","19","2026-12-31T11:53:58.000Z"\n` +
      `"36","10-Echegaray ""Pte"" Santiago","41.657906","-0.881161","23","8","14","2026-12-31T11:53:58.000Z"\n`;

    expect(parseQaStationsCsv(csv)).toEqual([
      {
        id: '2',
        name: '1-Palacio Congresos, Zaragoza',
        lat: 41.669943,
        lon: -0.903698,
        capacity: 19,
        bikesAvailable: 0,
        anchorsFree: 19,
        recordedAt: new Date('2026-12-31T11:53:58.000Z'),
      },
      {
        id: '36',
        name: '10-Echegaray "Pte" Santiago',
        lat: 41.657906,
        lon: -0.881161,
        capacity: 23,
        bikesAvailable: 8,
        anchorsFree: 14,
        recordedAt: new Date('2026-12-31T11:53:58.000Z'),
      },
    ]);
  });

  it('rejects missing columns and invalid station rows', () => {
    expect(() => parseQaStationsCsv('stationId,stationName\n1,Test\n')).toThrow(
      /columna requerida/
    );
    expect(() =>
      parseQaStationsCsv(`${HEADER}\n"2","Test","41","-0","19","20","0","2026-12-31T11:53:58.000Z"`)
    ).toThrow(/bikesAvailable fuera de capacidad/);
    expect(() =>
      parseQaStationsCsv(
        `${HEADER}\n"2","Test","41","0","19","0","19","2026-12-31T11:53:58.000Z"\n` +
          `"2","Duplicada","41","0","19","0","19","2026-12-31T11:53:58.000Z"`
      )
    ).toThrow(/duplicado/);
  });

  it('defaults to datosbizi.com and allows overriding the URL', () => {
    const previous = process.env.QA_STATIONS_CSV_URL;
    delete process.env.QA_STATIONS_CSV_URL;
    expect(qaStationsCsvUrl()).toBe(DEFAULT_QA_STATIONS_CSV_URL);
    process.env.QA_STATIONS_CSV_URL = 'http://localhost:3000/api/stations?format=csv';
    expect(qaStationsCsvUrl()).toBe('http://localhost:3000/api/stations?format=csv');
    if (previous === undefined) delete process.env.QA_STATIONS_CSV_URL;
    else process.env.QA_STATIONS_CSV_URL = previous;
  });
});
