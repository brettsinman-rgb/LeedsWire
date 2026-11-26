import type {Statistic} from '@/lib/matchday/types';
import {matchdayFont} from './font';
import styles from './match-stats.module.css';

// Presentation only: supplied labels/units allow new supported metrics without a new UI mapping.
export function MatchStats({home,away,stats}:{home:string;away:string;stats:Statistic[]}){
 return <div className={`${styles.comparison} ${matchdayFont.variable}`}>
  <div className={styles.teams}><div><span>Home</span><strong>{home}</strong></div><div><span>Away</span><strong>{away}</strong></div></div>
  {stats.length?<dl className={styles.list}>{stats.map(stat=>{
   const valid=(n:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
   const complete=valid(stat.home)&&valid(stat.away);
   const value=(n:number)=>valid(n)?`${n}${stat.unit==='percent'?'%':''}`:'—';
   const maximum=complete?Math.max(stat.home,stat.away):0;
   // Equal zeroes leave both tracks empty. Missing values never become zeroes or a comparison.
   const widths=complete&&maximum>0?[stat.home/maximum*100,stat.away/maximum*100]:[0,0];
   return <div className={styles.stat} key={stat.key} role="group" aria-label={stat.label}>
    <dt>{stat.label}</dt><dd>
     <span className={styles.value} aria-label={`${home}: ${valid(stat.home)?value(stat.home):'unavailable'}`}>{value(stat.home)}</span>
     <div className={styles.bars} aria-hidden="true" data-complete={complete}><span className={styles.track}><i style={{width:`${widths[0]}%`}}/></span><span className={styles.track}><i style={{width:`${widths[1]}%`}}/></span></div>
     <span className={styles.value} aria-label={`${away}: ${valid(stat.away)?value(stat.away):'unavailable'}`}>{value(stat.away)}</span>
    </dd>
   </div>;
  })}</dl>:<p className={styles.empty}>Verified statistics are not available. Missing values are not shown as zero.</p>}
 </div>;
}
