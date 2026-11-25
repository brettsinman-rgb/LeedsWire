import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { DailyGame } from '@/components/game/DailyGame';
import styles from '@/components/game/game.module.css';
export const metadata:Metadata={title:'Guess the Player | LeedsWire Play',description:'One Leeds United career. Three names. One daily challenge. Play free and share your result.',alternates:{canonical:'https://www.leedswire.com/play/guess-the-player'},openGraph:{title:'Guess the Player — LeedsWire',description:'Know the career. Name the player. Your daily Leeds challenge.',url:'https://www.leedswire.com/play/guess-the-player'}};
export default function GamePage(){return <><Header/><main className="min-h-screen pt-[var(--lw-header-offset)]"><div className={styles.wrap}><nav className={styles.breadcrumb} aria-label="Breadcrumb"><Link href="/">LeedsWire</Link><span>/</span><Link href="/play">Play</Link><span>/</span><span>Guess the Player</span></nav><DailyGame/></div></main></>}
