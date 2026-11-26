import { getDailyBriefEventStory } from "@/lib/pushStore";
import { resolveDailyBriefStory } from "@/lib/dailyBriefClick";
import { ArticleGrid } from "@/components/ArticleGrid";
import { AdPlacementSet } from "@/components/AdPlacementSet";
import { NextFixtureTrigger } from "@/components/NextFixturePopup";
import { Hero } from "@/components/Hero";
import Link from "next/link";
import { DailyGame } from "@/components/game/DailyGame";
import { HomeReview } from "@/components/home/HomeReview";
import homeStyles from "@/components/home/home.module.css";
import { MediaChannelNav } from "@/components/MediaChannelNav";
import { PageShell } from "@/components/PageShell";
import { SectionHeader } from "@/components/SectionHeader";
import { VideoChannelRows } from "@/components/VideoChannelRows";
import { getHomepageStories } from "@/lib/topStory";
import { getVideoChannelRows } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export default async function Home({ searchParams }: {
  searchParams: Promise<{ dailyBrief?: string | string[] }>;
}) {
  const { articles, topStory } = await getHomepageStories();
  const { dailyBrief } = await searchParams;
  const saved = typeof dailyBrief === "string"
    ? await getDailyBriefEventStory(dailyBrief).catch(() => null) : null;
  const selectedStory = saved ? resolveDailyBriefStory(saved, articles) : null;
  const heroStory = selectedStory ?? topStory;
  const latest = topStory
    ? articles.filter((article) => article.id !== topStory.id)
    : [];
  const videoRows = await getVideoChannelRows();

  return (
    <PageShell>
      <AdPlacementSet
        page="homepage"
        placement="top"
        className="bg-[#071827]/35 py-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:py-6"
      />
      {heroStory ? <Hero article={heroStory} /> : null}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 border-b border-white/15 py-1"><Link href="/matchday" className="flex min-h-11 items-center gap-3 text-sm font-semibold text-white">Matchday Centre <span className="text-xs text-slate-300">Fixtures & results ↗</span></Link><NextFixtureTrigger /></div>
        <section id="latest" className="pb-10">
          <SectionHeader
            eyebrow="Earlier Stories"
            title="Latest Leeds United News"
            href="/news"
            cta="View all news"
          />
          <ArticleGrid
            articles={latest.slice(0, 3)}
            layout="uniform"
            mobileColumns={1}
          />
          <div className={homeStyles.features}>
            <DailyGame compact />
            <HomeReview />
          </div>
          <ArticleGrid articles={latest.slice(3, 6)} layout="uniform" mobileColumns={1} />
        </section>

        <AdPlacementSet
          page="homepage"
          placement="mid"
          className="pb-10 sm:pb-12"
        />

        <section
          id="media"
          className="rounded-[1.15rem] bg-[radial-gradient(circle_at_82%_8%,rgba(255,221,0,0.08),transparent_26%),linear-gradient(135deg,rgba(14,29,48,0.88)_0%,rgba(8,24,42,0.84)_100%)] px-5 py-8 shadow-[0_22px_68px_rgba(0,0,0,0.22)] ring-1 ring-white/[0.08] sm:px-8 sm:py-10 lg:px-10"
        >
          <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-[#ffdd00]/85">
                Club Media
              </p>
              <h2 className="text-4xl font-semibold leading-none tracking-tight text-white sm:text-5xl">
                Club Media
              </h2>
              <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-300">
                Latest official and fan videos for Leeds United.
              </p>
            </div>
            <div className="w-full lg:max-w-xl">
              <MediaChannelNav title="Watch by channel" />
            </div>
          </div>
          <VideoChannelRows rows={videoRows} />
        </section>

        <AdPlacementSet
          page="homepage"
          placement="bottom"
          className="pt-10 sm:pt-12"
        />
      </div>
    </PageShell>
  );
}
