import Link from 'next/link';
import styles from './game.module.css';
export function PlayPromo(){return <section className={styles.promo} aria-label="Daily LeedsWire game"><div><p>LEEDSWIRE PLAY · A NEW CHALLENGE EVERY DAY</p><h2>How well do you know your Leeds?</h2><span>One career. Three names. Take your shot at Guess the Player.</span></div><Link className={styles.playLink} href="/play/guess-the-player">Play today <span aria-hidden="true">↗</span></Link></section>}
