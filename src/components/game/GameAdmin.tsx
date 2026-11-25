'use client';
import { useCallback,useEffect,useState } from 'react';
import styles from './game.module.css';
type State={today:string;eligible:number;excluded:number;lastSuccess:string|null;lastError:string|null;participation:{attempts:number;correct:number;withdrawn:number};history:{id:string;day:string;version:number;active:boolean;reason:string;disabledReason:string|null;snapshot:{difficulty:string;player:{displayName:string}}}[]};
export function GameAdmin({excluded}:{excluded:{name:string;reasons:string[]}[]}){
 const [state,setState]=useState<State|null>(null),[error,setError]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const refresh=useCallback(async()=>{try{const r=await fetch('/api/admin/games',{cache:'no-store'}),b=await r.json();if(!r.ok)throw Error(b.error);setState(b);}catch(e){setError(e instanceof Error?e.message:'Unavailable');}},[]);
 useEffect(()=>{void refresh();},[refresh]);
 async function action(action:string,id?:string){
  setBusy(true);setError('');setMessage('');
  try {const r=await fetch('/api/admin/games',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,id,reason})}),b=await r.json();if(!r.ok)throw Error(b.error);setMessage('Saved. Existing attempts remain tied to their original challenge; withdrawn results do not count.');await refresh();}
  catch(e){setError(e instanceof Error?e.message:'Could not save');}finally{setBusy(false);}
 }
 return <><div className={styles.adminNotice}>Seven days are prepared automatically. A disabled challenge stays disabled until you replace it. Replacement creates a new revision; supporters who already answered do not receive a second scored attempt.</div>{error&&<p role="alert">{error}</p>}<p role="status">{message}</p>
 {state&&<><p><strong>{state.eligible} eligible players</strong> · {state.excluded} excluded · {state.participation.attempts} attempts in the last 30 days · {state.participation.correct} valid correct · {state.participation.withdrawn} withdrawn</p><p>Last complete generation: {state.lastSuccess||'None'} · Status: {state.lastError||'Healthy'}</p><button disabled={busy} onClick={()=>void action('generate')}>Generate / recover upcoming schedule</button>
 <label htmlFor="game-reason">Reason for disabling or replacing a challenge</label><input id="game-reason" value={reason} maxLength={300} onChange={e=>setReason(e.target.value)} placeholder="Describe the verified error or correction"/>
 <div className={styles.tableScroll}><table><caption>Today and upcoming challenges — private answers</caption><thead><tr><th>London day</th><th>Player</th><th>Difficulty</th><th>Revision / status</th><th>Manage</th></tr></thead><tbody>{state.history.map(h=><tr key={h.id}><td>{h.day}{h.day===state.today?' · TODAY':''}</td><td>{h.snapshot.player.displayName}</td><td>{h.snapshot.difficulty}</td><td>v{h.version} · {h.active?'Active':'Withdrawn'}{h.disabledReason&&<p>{h.disabledReason}</p>}</td><td>{h.active&&<button disabled={busy||reason.trim().length<5} onClick={()=>void action('disable',h.id)}>Disable</button>}{!state.history.some(other=>other.day===h.day&&other.version>h.version)&&<button disabled={busy||reason.trim().length<5} onClick={()=>void action('replace',h.id)}>Replace safely</button>}</td></tr>)}</tbody></table></div></>}
 <details><summary>Excluded / disputed records ({excluded.length})</summary><ul>{excluded.map((p,i)=><li key={i}>{p.name}: {p.reasons.join(', ')}</li>)}</ul></details><p>Participation counts cover the last 30 days and represent anonymous browser attempts, not unique people. No names, emails or raw IP addresses are stored by the game.</p></>;
}
