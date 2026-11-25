// Local owner acceptance only. Explicit fake environment and outbound network interception.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const port=process.argv[2]||'3300';
const matchday=process.argv.includes('--matchday');
if(!/^\d{4,5}$/.test(port)||Number(port)>65535)throw Error('Use a local port between 1024 and 65535');
const root=process.cwd();
const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR||'/tmp',
 NODE_ENV:'development',NEXT_TELEMETRY_DISABLED:'1',LEEDSWIRE_ISOLATED_TEST:'1',VERCEL:'1',LEEDSWIRE_PREDICTOR_ENABLED:matchday?'true':'false',
 ...(matchday?{LEEDSWIRE_MATCHDAY_MODE:'demo',LEEDSWIRE_MATCHDAY_LOCAL_DIR:`/tmp/leedswire-phase5-review-${createHash('sha256').update(root).digest('hex').slice(0,12)}`} : {}),
 LEEDSWIRE_GAME_STORE:'local',LEEDSWIRE_GAME_LOCAL_DIR:`/tmp/leedswire-game-review-${createHash('sha256').update(root).digest('hex').slice(0,12)}`,
 LEEDSWIRE_ADMIN_AUTH_MODE:'legacy',LEEDSWIRE_ADMIN_PASSWORD:'e2e-admin',CRON_SECRET:'isolated-cron-only',
 SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'isolated-not-a-key',YOUTUBE_API_KEY:'isolated-not-a-key',
 FOOTBALLDATA_IO_KEY:'',API_FOOTBALL_KEY:'',NEXT_PUBLIC_GA_ID:'',LEEDSWIRE_PUSH_ENABLED:'false',
 LEEDSWIRE_FULLTIME_PUSH_ENABLED:'false',LEEDSWIRE_DAILY_BRIEF_PUSH_ENABLED:'false',VAPID_PUBLIC_KEY:'',VAPID_PRIVATE_KEY:'',VAPID_SUBJECT:'',
 NODE_OPTIONS:`--require=${JSON.stringify(resolve(root,'tests/fixtures/offline-network.cjs'))}`};
console.log(`Local review: http://localhost:${port}/play/guess-the-player\nLocal admin: /admin/login — test password: e2e-admin\nGame facts are real; other feeds and administrator services are isolated fixtures. No production connection.`);
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--hostname','127.0.0.1','-p',port],{cwd:root,env,stdio:'inherit'});
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>child.kill(signal));
child.on('exit',code=>{process.exitCode=code||0;});
