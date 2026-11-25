import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { MysteryGraphic } from '@/components/game/PlayerCard';
import {matchdayFont} from '@/components/matchday/font';
import predictorStyles from '@/components/predictor/predictor.module.css';
import styles from '@/components/game/game.module.css';
export const metadata:Metadata={title:'Play | LeedsWire',description:'A daily challenge for Leeds United supporters. Play Guess the Player, test your knowledge and share your result. Predict Leeds scores and follow your season.',alternates:{canonical:'https://www.leedswire.com/play'}};
export default function Play(){return <><Header/><main className="min-h-screen pt-[var(--lw-header-offset)]"><div className={styles.wrap}><p className={styles.eyebrow}>YOUR DAILY FOOTBALL FIX</p><h1 className={styles.hubTitle}>LeedsWire Play</h1><p className={styles.hubLead}>A little Leeds knowledge. A new challenge every day.</p><div className={styles.hubGrid}><section className={styles.hubCard}><div><p className={styles.eyebrow}>DAILY · THREE CHOICES</p><h2>Guess the Player</h2><p>One Leeds career. Can you put a name to the numbers?</p><Link href="/play/guess-the-player" className={styles.playLink}>Play today’s challenge <span aria-hidden="true">↗</span></Link></div><div className={styles.hubArt}><MysteryGraphic/></div></section><section className={`${predictorStyles.promo} ${matchdayFont.variable}`}><div><small>BEFORE EVERY MATCH</small><h2>Score Predictor</h2><p>Call the Leeds score. Earn points. Follow your season.</p><Link href="/play/score-predictor">Make your prediction <span aria-hidden="true">↗</span></Link></div><div className={predictorStyles.promoScore} aria-hidden="true">?–?</div></section></div></div></main></>}
