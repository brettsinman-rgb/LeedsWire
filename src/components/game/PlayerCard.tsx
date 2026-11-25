import { useId } from 'react';
import Image from 'next/image';
import type { Question } from '@/lib/game/types';
import styles from './game.module.css';

// Original vector portrait. Unique paint IDs also allow multiple cards on one page.
export function MysteryGraphic() {
 const id = useId().replace(/:/g, '');
 return <svg viewBox="0 0 240 190" fill="none" aria-hidden="true">
  <defs>
   <linearGradient id={`${id}-body`} x1="62" y1="25" x2="174" y2="194" gradientUnits="userSpaceOnUse"><stop stopColor="#334555"/><stop offset=".43" stopColor="#132331"/><stop offset="1" stopColor="#07131e"/></linearGradient>
   <linearGradient id={`${id}-edge`} x1="78" y1="30" x2="150" y2="150" gradientUnits="userSpaceOnUse"><stop stopColor="currentColor" stopOpacity=".7"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient>
  </defs>
  <path d="M16 190c3-33 17-47 48-55l26-10 4-24c-8-9-12-19-13-30-7-1-9-18-4-21-2-28 12-44 41-45 31-1 49 15 46 45 6 2 4 19-3 22-1 12-6 21-13 29l4 24 25 10c30 8 44 22 47 55Z" fill={`url(#${id}-body)`}/>
  <path d="M78 48C76 21 92 5 119 5c19 0 34 7 41 22-18-10-43-16-65-4L84 49l3 30 11 22-4 24-27 11-30 18" stroke={`url(#${id}-edge)`} strokeWidth="2"/>
  <path d="m96 98 24 13 27-13-12 22h-27Zm-6 28 30 18 32-18-12 31-20-8-19 8Z" fill="#43515d" opacity=".38"/>
  <path d="m65 136 30 26 5 28m75-54-30 26-5 28M120 149v41" stroke="currentColor" strokeOpacity=".17"/>
  <path d="m36 168 43 22H19Zm168 0-43 22h60Z" fill="currentColor" opacity=".05"/>
 </svg>;
}

const flags:Record<string,string> = {Australia:'🇦🇺',Brazil:'🇧🇷','Ivory Coast':'🇨🇮',Jamaica:'🇯🇲',Netherlands:'🇳🇱','New Zealand':'🇳🇿',Norway:'🇳🇴','Republic of Ireland':'🇮🇪','South Africa':'🇿🇦',Spain:'🇪🇸','United States':'🇺🇸',Wales:'🏴\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}'};
function NationalityFlag({nationality}:{nationality:string}) {
 // Basic crosses drawn here; other flags use the device's Unicode emoji, not copied artwork.
 // Northern Ireland is intentionally text-only rather than assigning a disputed flag.
 if(nationality==='England')return <svg className={styles.flag} viewBox="0 0 30 20" aria-hidden="true"><path fill="#fff" d="M0 0h30v20H0z"/><path fill="#bd2537" d="M12 0h6v20h-6zM0 7h30v6H0z"/></svg>;
 if(nationality==='Scotland')return <svg className={styles.flag} viewBox="0 0 30 20" aria-hidden="true"><path fill="#1764ae" d="M0 0h30v20H0z"/><path stroke="#fff" strokeWidth="4" d="m0 0 30 20M0 20 30 0"/></svg>;
 return flags[nationality]?<span className={styles.flagEmoji} aria-hidden="true">{flags[nationality]}</span>:null;
}
export function PlayerCard({question,answer}:{question:Question;answer?:string}) {
 const c=question.clues;
 return <section className={styles.card} data-level={question.difficulty} data-revealed={Boolean(answer)} aria-label="Player career clues">
  <div className={styles.cardFoil}>
   <div className={styles.cardTop}><Image className={styles.brandIcon} src="/images/favicon.png" alt="LeedsWire" width={28} height={28} unoptimized/><span>LEEDSWIRE<br/><b>PLAYER ARCHIVE</b></span><span className={styles.difficulty}>{question.difficulty}</span></div>
   <div className={styles.art}><div className={styles.portraitLines}/><MysteryGraphic/><span className={styles.edition}>THE ELLAND ROAD YEARS</span><span className={styles.archiveNumber}>#{String(question.number).padStart(3,'0')}</span></div>
   <div className={styles.cardBody}><p className={styles.cardOverline}>{answer?'PLAYER REVEALED':'NAME THE LEEDS PLAYER'}</p><h2 className={styles.mysteryName}>{answer||'Who am I?'}</h2>
    <div className={styles.identityClues}><span><NationalityFlag nationality={c.nationality}/>{c.nationality}</span><span>{c.position}</span></div>
    <div className={styles.careerYears}><span>YEARS AT LEEDS</span><strong>{c.years}</strong></div>
    <div className={styles.numbers}><div><strong>{c.appearances}</strong><span>LEAGUE APPEARANCES</span></div><div><strong>{c.goals}</strong><span>LEAGUE GOALS</span></div></div>
   </div><div className={styles.cardFoot}><span/>LEEDS UNITED · SENIOR LEAGUE<span/></div>
  </div>
 </section>;
}
