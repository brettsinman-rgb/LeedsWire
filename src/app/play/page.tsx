import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { MysteryGraphic } from '@/components/game/PlayerCard';
import styles from '@/components/game/game.module.css';
export const metadata:Metadata={title:'Play | LeedsWire',description:'A daily challenge for Leeds United supporters. Play Guess the Player, test your knowledge and share your result.',alternates:{canonical:'https://www.leedswire.com/play'}};
export default function Play(){return <><Header/><main className="min-h-screen pt-[var(--lw-header-offset)]"><div className={styles.wrap}><p className={styles.eyebrow}>LEEDSWIRE PLAY</p><h1 className={styles.hubTitle}>Your club.<br/>Your daily challenge.</h1><p className={styles.hubLead}>A little football knowledge goes a long way. Make LeedsWire Play part of your matchday — and every day in between.</p><section className={styles.hubCard}><div><p className={styles.eyebrow}>NEW · ONE CHALLENGE EVERY DAY</p><h2>Guess the Player</h2><p>A career in clues. Three familiar names. Can you find the Leeds player hiding in the numbers?</p><Link href="/play/guess-the-player" className={styles.playLink}>Play today’s challenge <span aria-hidden="true">↗</span></Link></div><div className={styles.hubArt}><MysteryGraphic/><p>WHO WORE THE SHIRT?</p></div></section></div></main></>}
