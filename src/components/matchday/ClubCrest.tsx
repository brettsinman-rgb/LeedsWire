import styles from './matchday.module.css';
// No club mark is newly published without documented rights. Initials are a neutral fallback,
// not an invented crest; keep the same space available for a permitted asset in future.
export function ClubCrest({name,large=false}:{name:string;large?:boolean}){
 const initials=name.split(/\s+/).filter(w=>!['FC','AFC'].includes(w)).slice(0,2).map(w=>w[0]).join('');
 return <span className={`${styles.crest} ${large?styles.crestLarge:''}`} role="img" aria-label={`${name}: crest unavailable`} title="Club crest unavailable · neutral initials">{initials}</span>;
}
