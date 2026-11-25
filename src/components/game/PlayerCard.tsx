import type { Question } from '@/lib/game/types';
import styles from './game.module.css';
export function MysteryGraphic(){return <svg viewBox="0 0 280 190" fill="none" aria-hidden="true"><ellipse cx="140" cy="177" rx="90" ry="9" fill="#071827" opacity=".12"/><circle cx="140" cy="83" r="76" stroke="#fff" strokeOpacity=".35"/><circle cx="140" cy="83" r="61" stroke="#fff" strokeOpacity=".18"/><path d="M116 71 85 81 52 115l32 29 18-17v51h76v-51l18 17 32-29-33-34-31-10c-7 15-41 15-48 0Z" fill="url(#shirt)" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5"/><path d="m116 71 24 16 24-16M102 127V98m76 29V98" stroke="#ffdd00" strokeWidth="3"/><circle cx="140" cy="46" r="24" fill="#0d2a50"/><text x="140" y="145" textAnchor="middle" fill="#fff" fontFamily="Arial" fontWeight="800" fontSize="45">?</text><defs><linearGradient id="shirt" x1="85" y1="82" x2="187" y2="184" gradientUnits="userSpaceOnUse"><stop stopColor="#265b9a"/><stop offset="1" stopColor="#0b2545"/></linearGradient></defs></svg>}
export function PlayerCard({question,answer}:{question:Question;answer?:string}) {
 const c=question.clues;
 return <section className={styles.card} aria-label="Player career clues">
  <div className={styles.cardTop}><span>LEEDSWIRE <b>ARCHIVE</b></span><span className={styles.difficulty} data-level={question.difficulty}>{question.difficulty}</span></div>
  <div className={styles.art}><span className={styles.cardMark}>LW</span><MysteryGraphic/><span className={styles.edition}>THE DAILY PLAYER</span></div>
  <div className={styles.cardBody}><p className={styles.cardOverline}>{answer?'THE REVEAL':'ONE CLUB. A LIFETIME OF NAMES.'}</p><h2 className={styles.mysteryName}>{answer||'Who am I?'}</h2>
   <div className={styles.identityClues}><span>{c.nationality}</span><span>{c.position}</span></div>
   <div className={styles.careerYears}><span>YEARS AT LEEDS</span><strong>{c.years}</strong></div>
   <div className={styles.numbers}><div><strong>{c.appearances}</strong><span>LEAGUE APPEARANCES</span></div><div><strong>{c.goals}</strong><span>LEAGUE GOALS</span></div></div>
  </div><div className={styles.cardFoot}>LEEDS UNITED · SENIOR LEAGUE CAREER</div>
 </section>;
}
