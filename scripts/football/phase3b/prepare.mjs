import { writeFile,readFile,mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { localDatabase } from '../../../tests/helpers/local-database.mjs';
import { loadRealPlayers,generateExamples,importRealPlayers } from './real-players.mjs';
import { renderExamples,examplesTable } from './render.mjs';

const args=process.argv.slice(2);
if(args.length && (args.length!==2 || args[0]!=='--save-local' || /^https?:/.test(args[1]))) throw Error('Use --save-local /local/directory, or no arguments');
const dataset=await loadRealPlayers(),examples=generateExamples(dataset);
await writeFile('data/football/real/challenges.json',JSON.stringify({privateReviewOnly:true,licence:dataset.licence,examples},null,2)+'\n');
await writeFile('docs/phase-3b-challenges.html',renderExamples(examples));
await writeFile('docs/phase-3b-evidence/challenges.md',examplesTable(examples)+'\n');
const db=await localDatabase(14);
try {
  const result=await importRealPlayers(db,dataset);
  if(args.length) {
    const dir=resolve(args[1]);await mkdir(dir,{recursive:true});
    const bytes=Buffer.from(await (await db.dumpDataDir('gzip')).arrayBuffer());
    const file=resolve(dir,'football.tar.gz');await writeFile(file,bytes,{mode:0o600});
    const restored=new PGlite({loadDataDir:new Blob([await readFile(file)]),extensions:{pgcrypto}});
    try {
      const {rows}=await restored.query(`select count(*)::int n from football.players p join football.observations o on p.observation_id=o.id where o.verification='verified'`);
      if(rows[0].n!==dataset.playerCount)throw Error('Restored player count mismatch');
      result.snapshot={file,sha256:createHash('sha256').update(bytes).digest('hex'),restoreVerifiedPlayers:rows[0].n};
    } finally {await restored.close();}
    await writeFile(resolve(dir,'manifest.json'),JSON.stringify(result,null,2)+'\n');
  }
  console.log(JSON.stringify({...result,examples:examples.length},null,2));
} finally {await db.close();}
