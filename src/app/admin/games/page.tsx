import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { readFile } from 'node:fs/promises';
import { hasAdminSession } from '@/lib/admin/auth';
import { GameAdmin } from '@/components/game/GameAdmin';
import styles from '@/components/game/game.module.css';
export const metadata:Metadata={title:'LeedsWire Game Management',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default async function AdminGames(){
 if(!await hasAdminSession())redirect('/admin/login');
 const excluded=JSON.parse(await readFile('data/football/real/excluded.json','utf8')).records;
 return <main className={styles.admin}><Link href="/admin/ads">Advertising controls</Link> · <Link href="/play/guess-the-player">Open game</Link><p><Link href="/admin/predictor">Score Predictor administration →</Link></p><h1>Guess the Player management</h1><GameAdmin excluded={excluded}/></main>;
}
