import { localDatabase } from '../../tests/helpers/local-database.mjs';
import { seedWikidata,seedSynthetic,seedSyntheticMatch } from './seed.mjs';
const db=await localDatabase(14);
try {
  await seedWikidata(db);
  await seedSyntheticMatch(db,await seedSynthetic(db));
  console.log(JSON.stringify({localOnly:true, database:'Ephemeral PostgreSQL; discarded on exit',
    players:(await db.query(`select o.verification,count(*)::int as count from football.players p join football.observations o on o.id=p.observation_id group by 1 order by 1`)).rows,
    statistics:(await db.query(`select o.verification,s.scope,count(*)::int as count from football.player_statistics s join football.observations o on o.id=s.observation_id group by 1,2 order by 1,2`)).rows,
    careers:(await db.query(`select o.verification,min(c.start_year) as earliest,max(c.start_year) as latest,count(*)::int as spells from football.club_careers c join football.observations o on o.id=c.observation_id group by 1 order by 1`)).rows,
    matchData:(await db.query(`select (select count(*)::int from football.fixtures) synthetic_fixtures,(select count(*)::int from football.lineups) synthetic_lineup_rows,(select count(*)::int from football.match_events) synthetic_events,(select count(*)::int from football.match_statistics) synthetic_statistics,(select count(*)::int from football.standings_rows) synthetic_standings_rows`)).rows[0],
    gameReadyRealPlayers:0, verifiedRealMatches:0, hostedWrites:0, extraCostAUD:0},null,2));
} finally { await db.close(); }
