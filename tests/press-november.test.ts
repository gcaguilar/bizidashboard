import {expect,it} from 'vitest';
import {coherentMonthRows} from '@/lib/insights/rules/context';
import {detectWeekdayAnomalies} from '@/lib/insights/rules/shared';

it('keeps the sealed November Mondays together even with denser daily rollups',()=>{
  const hours = [30794,36995,41874,40867,40528].map((demandScore,n)=>({
    day:'2026-11-'+String(2+7*n).padStart(2,'0'), demandScore,
    sampleCount:[198720,198720,197892,198444,198444][n]!
  }));
  const competing = hours.map(row=>({...row,demandScore:8220,sampleCount:row.sampleCount+1}));
  expect(detectWeekdayAnomalies(coherentMonthRows(hours,competing))[0]).toMatchObject({
    day:'2026-11-02', baseline:40528,direction:'down'
  });
  expect(coherentMonthRows(hours.slice(1),competing)).toHaveLength(4);
});
