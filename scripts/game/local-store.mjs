import { createHash } from 'node:crypto';
import { localDatabase } from '../../tests/helpers/local-database.mjs';
const holder=globalThis;
export async function localGameDatabase() {
  if(process.env.VERCEL_ENV==='production' || process.env.LEEDSWIRE_GAME_STORE!=='local' || (process.env.VERCEL==='1' && process.env.LEEDSWIRE_ISOLATED_TEST!=='1'))throw Error('Local store is disabled on hosted deployments');
  const dir=process.env.LEEDSWIRE_GAME_LOCAL_DIR || `/tmp/leedswire-game-${createHash('sha256').update(process.cwd()).digest('hex').slice(0,12)}`;
  holder.leedswireLocalGameDB ??= localDatabase(15,dir).catch(e=>{holder.leedswireLocalGameDB=undefined;throw e;});
  return holder.leedswireLocalGameDB;
}
export async function localGameRpc(operation,payload) {
  const db=await localGameDatabase();
  return (await db.query('select public.leedswire_game($1,$2::jsonb) result',[operation,JSON.stringify(payload)])).rows[0].result;
}
