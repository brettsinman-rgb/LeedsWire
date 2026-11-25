// Explicit read-only recovery command. Never used by the application or CI.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
const [exportPath, envPath, destination]=process.argv.slice(2);
if (!exportPath || !envPath || !destination) throw new Error('Usage: node scripts/backup-storage-readonly.mjs PRIVATE_EXPORT ENV_FILE PRIVATE_DESTINATION');
const env=await readFile(envPath,'utf8');
function value(name) { const found=env.match(new RegExp(`^${name}=(.*)$`,'m')); return found?.[1].trim().replace(/^(["'])(.*)\1$/,'$2'); }
const url=value('SUPABASE_URL'), key=value('SUPABASE_SERVICE_ROLE_KEY');
if (!url || !key) throw new Error('Missing local configuration; no credentials displayed');
const data=JSON.parse(await readFile(exportPath,'utf8')).rows[0].recovery;
const manifest=[];
const digest=b=>createHash('sha256').update(b).digest('hex');
for (const object of data.objects) {
  const relative=`${object.bucket_id}/${object.name}`;
  if (relative.split('/').some(p=>!p || p==='.' || p==='..') || /[\\\x00-\x1f]/.test(relative)) throw new Error('Unsafe storage path');
  const target=path.join(destination,'objects',relative), restored=path.join(destination,'restored-objects',relative);
  const response=await fetch(`${url.replace(/\/$/,'')}/storage/v1/object/${relative.split('/').map(encodeURIComponent).join('/')}`,{method:'GET',redirect:'error',headers:{apikey:key,authorization:`Bearer ${key}`},signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw new Error(`Storage download failed with HTTP ${response.status}; private path withheld`);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if (object.metadata?.size != null && bytes.length !== Number(object.metadata.size)) throw new Error('Object changed during export; repeat the read-only snapshot');
  await mkdir(path.dirname(target),{recursive:true,mode:0o700}); await mkdir(path.dirname(restored),{recursive:true,mode:0o700});
  await writeFile(target,bytes,{mode:0o600}); await copyFile(target,restored);
  if (digest(await readFile(restored)) !== digest(bytes)) throw new Error('Local restored object checksum mismatch');
  manifest.push({path:relative,bytes:bytes.length,sha256:digest(bytes),restored:'PASS'});
}
await writeFile(path.join(destination,'storage-manifest.private.json'),JSON.stringify(manifest,null,2)+'\n',{mode:0o600});
const evidence={status:'PASS',capturedAt:new Date().toISOString(),objects:manifest.length,bytes:manifest.reduce((s,o)=>s+o.bytes,0),checks:'Authenticated read-only downloads; metadata byte lengths; SHA-256 comparison against a second local restored copy.',limitations:'No hosted storage restore or ACL recreation was performed. Local copies contain private operational data and require encrypted off-device backup.'};
await writeFile('docs/phase-2d-evidence/storage-restore.json',JSON.stringify(evidence,null,2)+'\n');
console.log(`Storage download and local restoration: PASS (${manifest.length} objects; checksums match)`);
