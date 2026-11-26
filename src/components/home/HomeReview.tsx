'use client';

import {useEffect, useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type {PublicReviews} from '@/lib/reviews/types';
import styles from './home.module.css';

// Reuses the existing public archive and its publication/permission filtering.
export function HomeReview() {
  const [data, setData] = useState<PublicReviews | null>(null);
  const [failed, setFailed] = useState(false);
  const [failedImage, setFailedImage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/reviews', {cache:'no-store', signal:controller.signal});
        if (!response.ok) throw Error();
        const result = await response.json();
        if (!controller.signal.aborted) {setData(result); setFailed(false);}
      } catch {if (!controller.signal.aborted) setFailed(true);}
    }
    void load();
    const refresh = () => {if (!document.hidden) void load();};
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', refresh);};
  }, []);
  const review = failed ? null : data?.reviews[0];
  const artwork = review?.content.thumbnail || data?.presenter.image;
  const match = review?.match;
  const date = match?.kickoff ? new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'long', year:'numeric'}).format(new Date(match.kickoff)) : 'Match date to be confirmed';
  return <section className={styles.review} aria-label="Latest LeedsWire Review">
    <div className={styles.reviewHeading}><Image src="/images/favicon.png" alt="LeedsWire" width={28} height={28} unoptimized/><div><p>AFTER THE FINAL WHISTLE</p><h2>The LeedsWire Review</h2></div></div>
    <Link href="/review" className={styles.poster} aria-label="Open The LeedsWire Review">
      {artwork && artwork !== failedImage ? <Image src={artwork} alt="Latest review thumbnail" fill sizes="(max-width:800px) 90vw, 400px" unoptimized onError={()=>setFailedImage(artwork)}/> : <span>Proper Leeds.<br/><em>Proper opinions.</em><small>Presenter video coming soon</small></span>}
    </Link>
    <h3>{review?.content.title ?? 'Our take. After the final whistle.'}</h3>
    {match ? <><div className={styles.score}><span>{match.home.name}</span><b>{match.score ? `${match.score.home}–${match.score.away}` : '—'}</b><span>{match.away.name}</span></div><p className={styles.date}>{date}{match.score?.scope === 'after_extra_time' ? ' · After extra time' : match.score?.scope === 'as_reported' ? ' · Score period unconfirmed' : ''}{match.score?.penalties ? ' · Penalties: see full review' : ''}</p></> : <p className={styles.date}>{failed ? 'Reviews are temporarily unavailable.' : data ? 'The latest published review will appear here.' : 'Loading the latest review…'}</p>}
    {match && data?.mode === 'provider' && <p className={styles.date}>Match data: <a href="https://footballdata.io/" rel="noopener noreferrer" target="_blank">Footballdata.io</a>.</p>}
    {data?.mode === 'demo' && <p className={styles.demo}>Synthetic match & sample commentary.</p>}
    <Link className={styles.reviewLink} href="/review">{review?.content.videoId && !review.content.demoVideo ? 'Watch the full review' : 'Read the full review'} <span aria-hidden="true">↗</span></Link>
  </section>;
}
