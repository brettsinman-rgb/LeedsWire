import { readdir,readFile,writeFile,mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2]||process.cwd();
async function files(dir){const out=[];for(const entry of await readdir(dir,{withFileTypes:true})){const p=join(dir,entry.name);if(entry.isDirectory())out.push(...await files(p));else out.push(p);}return out;}
const dataset=JSON.parse(await readFile(join(root,'data/football/real/players.json'),'utf8'));
const chunks=(await files(join(root,'.next/static'))).filter(p=>p.endsWith('.js'));
for(const file of chunks){const text=await readFile(file,'utf8');assert.ok(!text.includes(dataset.sourceSnapshotSha256),'Catalogue hash in browser bundle');for(const p of dataset.players)assert.ok(!text.includes(p.fullName),`Player record in browser bundle: ${p.id}`);}
const routes=['api/play/daily','api/play/answer','api/cron/games','api/admin/games'];
for(const route of routes){const trace=JSON.parse(await readFile(join(root,`.next/server/app/${route}/route.js.nft.json`),'utf8'));assert.ok(trace.files.some(p=>p.endsWith('/data/football/real/players.json')),`Missing catalogue trace: ${route}`);assert.ok(trace.files.some(p=>p.endsWith('/data/football/real/source-checks.json')),`Missing source checks: ${route}`);}
await mkdir('docs/phase-4-evidence',{recursive:true});
const result={browserChunksChecked:chunks.length,rawPlayerRecordsInBrowser:0,catalogueHashInBrowser:false,serverOnlyCatalogueTraces:routes,pass:true};
await writeFile('docs/phase-4-evidence/build-boundary.json',JSON.stringify(result,null,2)+'\n');console.log(result);
