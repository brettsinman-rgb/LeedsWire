**LeedsWire 2.0 — Phase 1 platform audit**
**Audit date: 25 November 2026, Australia/Brisbane**

**Recommendation: retain the existing Next.js and Supabase foundation, but resolve security, content rights and automation reliability before adding the proposed games and AI media pipeline.** LeedsWire is a functioning aggregation website with useful operational components. It is not yet ready to operate as the proposed largely unattended entertainment business.

This audit inspected the repository at commit `ddf1691`, the live website at desktop and mobile widths, six configured RSS feeds, selected production database status records, dependency advisories and official service documentation.

No existing project files were changed. No dependencies were installed or updated. No database writes, notifications, publishing, deployments or paid-service activations were performed. Repository tests were inspected but not executed; browser checks blocked mutation requests and analytics.

Evidence labels used below:

- **Verified:** observed in source, public responses or selected database records. Source verification does not automatically establish production configuration.
- **Assessment:** interpretation of that evidence.
- **Recommendation / estimate:** proposed future work or planning assumptions.
- **Unknown:** access or evidence was insufficient.

**1. Executive summary**

The strongest existing assets are the responsive frontend, functioning news and YouTube aggregation, configurable advertising system, Supabase integration, and working daily-brief and full-time push jobs.

The main constraints are:

| Priority | Finding | Business consequence |
|---|---|---|
| **Critical** | Locked Next.js and image-processing dependencies match published security advisories. | Security remediation must precede platform expansion. Deployment exploitability was not tested. |
| **High** | The local admin password is predictable; sessions lack server-enforced expiry and individual revocation. | Inadequate protection for an increasingly valuable publishing and commercial system. |
| **High** | Content and image permissions are not evidenced; long publisher excerpts reach the delivered HTML. | Aggregation cannot be treated as commercially cleared content. |
| **High** | Notification jobs reserve an event before delivery and cannot automatically resume interrupted deliveries. | Duplicate prevention exists, but reliable completion does not. |
| **High** | No verified historical football database, supporter identity system or game/scoring engine exists. | Most LeedsWire 2.0 engagement features require new backend capabilities. |
| **High** | Public rendering performs substantial external fetching and image enrichment. | Provider failures, traffic growth and cold starts can affect page availability and cost. |
| **Medium** | Intrusive overlays, hydration errors, layout shifts and incomplete navigation reduce usability. | The current presentation needs refinement to meet the premium brief. |

The operating targets are **conditionally feasible**, with important qualifications:

- Routine games and post-match production can be automated after a verified data foundation and exception handling are established.
- Official social publishing APIs exist, but account permissions, token maintenance and platform restrictions remain dependencies.
- A small launch can plausibly operate below **A$250/month**. This does not include development, historical research, substantial content licences or ongoing sales work.
- Less than one hour of weekly routine maintenance should be an acceptance criterion demonstrated in operation.
- There is insufficient audience or commercial evidence to forecast A$2,000–A$5,000 monthly revenue.

**2. Existing architecture and technology stack**

The repository contains one Next.js application in `leedswire/`.

| Layer | Verified implementation |
|---|---|
| Framework | Next.js **16.2.9**, App Router |
| UI | React / React DOM **19.2.4** |
| Language | TypeScript; lockfile resolves **5.9.3** |
| Styling | Tailwind CSS **4.3.0**, custom CSS and extensive inline utility classes |
| Hosting | Live HTTP headers identify **Vercel** |
| Database | **Supabase Postgres**, accessed through REST and database RPC functions |
| File storage | Supabase public `ads` bucket and local `public/` assets |
| Notifications | `web-push`, VAPID and a browser service worker |
| Analytics | Google Analytics and `@vercel/analytics` |
| Archive extraction | `fflate` for uploaded HTML5 advertising ZIPs |
| Checks | ESLint, TypeScript-based test scripts and Playwright |
| Database changes | Nine SQL migration files |
| Deployment configuration | `vercel.json`, Next configuration and Git history |

Source: [package manifest](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/package.json), [deployment configuration](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/vercel.json).

The principal data paths are:

```text
Visitors → Vercel / Next.js
                    ├─ RSS feeds and publisher HTML
                    ├─ YouTube Data API
                    ├─ Official Leeds fixture HTML
                    └─ Supabase: advertising, ratings and push records

Scheduled requests → daily brief / full-time monitor
                    → Supabase event reservation
                    → browser push services
```

**Code quality assessment**

Useful separation exists between components, configuration, data adapters and notification logic. The full-time monitor has injectable dependencies, explicit matching rules and meaningful regression tests. Database uniqueness constraints protect notification reservations.

However:

- `adCreatives.ts` is approximately 1,224 lines and combines validation, storage, database operations and campaign conversion.
- Database request handling is repeated across modules, with inconsistent timeouts and error reporting.
- Several production feed failures are logged only in development.
- In-memory URL and image caches lack expiry or size bounds.
- Club, season, provider identifiers and branding are hardcoded.
- The README remains largely a scaffold and does not describe the complete operational environment.
- No repository CI workflow was found.
- The installed framework documentation marks the `middleware` filename convention as deprecated in favour of `proxy`. This is maintenance debt, separate from the security findings.

**Scalability and mobile suitability**

Next.js and Postgres are suitable for the next stage. A framework rewrite is not justified.

The limiting design is fetching and preparing external content during visitor requests. Introduce persisted ingestion and shared application services before increasing traffic.

Future native applications could reuse TypeScript business rules and authenticated APIs. Existing React DOM components would still need adaptation or replacement for native UI. The PWA is a useful intermediate product; its service worker currently supports notifications, not an offline content experience.

**3. Current functionality inventory**

All six principal public pages returned HTTP 200 during browser inspection.

| Page / surface | Existing functionality | Audit assessment |
|---|---|---|
| `/` | Latest-story hero, six additional stories, five YouTube channel groups, advertising, fixture popup and promotional popup | Working; crowded first visit and weak editorial prioritisation |
| `/news` | Aggregated article list | Working; “archive” is the current feed collection, without persistent history, search or pagination |
| `/transfers` | Featured transfer story, recent links and article grid | Working; categories are mostly presentation rather than functioning classification/filtering |
| `/media` | YouTube channel navigation and embedded video modal | Working; unrelated uploads can pass relevance checks |
| `/premier-league-news` | BBC index discovery and article metadata extraction | Working in the sample; depends on HTML scraping |
| `/audio` | One locally hosted “We Are Leeds” track, playback controls and sharing | Metadata loaded successfully; this is not podcast aggregation |
| `/ad-preview` | Advertising layouts, campaign information and fallback diagnostics | Public HTTP 200; no `noindex` directive observed |
| `/admin/login` | Password login | Public login page; noindex present |
| `/admin/ads` | Placement toggles, creative upload/activation/deletion, scheduling and audit history | Anonymous request correctly redirected to login; mutations not exercised |
| `/manifest.webmanifest` and `/sw.js` | Installability foundation and push handling | Present; real-device installation and delivery not tested |
| `/latest`, `/official` | Configured permanent redirects to `/` | Verified in configuration |

The 20 API route files cover article ratings, fixture lookup, push subscription/status/unsubscription, notification click tracking, scheduled jobs, administrative diagnostics, advertising changes and HTML5 creative delivery.

Additional observations:

- **Article ratings:** database tables, API endpoints and client helper functions exist, but the current card UI does not call the rating helpers. This is dormant infrastructure, not a complete visible supporter feature.
- **Podcasts:** no podcast RSS ingestion, episode model or podcast library was found. YouTube podcasts may appear within channel feeds.
- **Match information:** next-fixture display and final-score notifications exist. There is no comprehensive matchday centre, scorer timeline, lineup display, statistics page or results archive.
- **Absent:** supporter accounts, Guess the Player, Missing XI, daily quizzes, predictions, supporter player ratings, streaks, leaderboards, private leagues, newsletters, AI reviews, social publishing and payments.

**4. Existing automation inventory**

| Automation | Verified behaviour | Limitation |
|---|---|---|
| News retrieval | Fetches configured feeds during application requests; declares 300-second revalidation | Not a durable scheduled ingestion service |
| BBC Premier League retrieval | Discovers up to 18 article URLs and fetches metadata | HTML-dependent; no durable last-good dataset |
| YouTube retrieval | Resolves uploads playlists, fetches videos, excludes short/private/non-embeddable items | Declares 30-minute revalidation, but page caching configuration requires correction |
| Fixture retrieval | Official fixture HTML parsed through a six-hour cache | Slow to reflect late changes; single upstream structure |
| Daily brief | Two UTC schedules accommodate British daylight saving; selects an eligible recent story | One reserved event per day/article; interrupted delivery cannot resume |
| Full-time monitor | Runs every three minutes, with an approximately 195-minute match window | Premier League and 2026/27-specific; no per-recipient retry ledger |
| Advertising | Campaign dates, enabled states, creative fallback and audit recording | No commercial booking, billing or sponsor reporting workflow |
| Push cleanup | Deactivates permanently expired subscriptions | Not a general recovery or monitoring system |
| Build validation | Advertising asset validation before build | Does not demonstrate automated deployment quality gates |

**Production operation was verified.** Selected database records showed:

- **Two active push subscriptions.**
- Latest daily brief on **24 November, 9:30 pm Brisbane time**, with two successful deliveries and zero recorded failures.
- Latest full-time dispatch on **22 November, approximately 3:24 am Brisbane time**, with two successful deliveries and no unfinished recipients.
- A recent full-time evaluation correctly skipped polling outside its monitoring window.

These records establish operation at a very small scale. “Successful” means accepted by the push service, not necessarily displayed or read.

The full-time schedule generates approximately **14,400 invocations per 30-day month**. Most do not call the football provider. Its window permits roughly 66 provider calls per fixture at maximum cadence.

The existing schedules are UTC configuration. Fixture presentation correctly converted the inspected Saturday 15:00 UTC kickoff to **Sunday 1:00 am in Brisbane**.

Sources: [daily brief service](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/lib/dailyBriefService.ts), [full-time monitor](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/lib/fullTimeMonitor.ts), [operational documentation](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/docs/full-time-notifications.md).

**5. Identified bugs and technical issues**

| Priority | Verified finding | Recommended treatment |
|---|---|---|
| **High** | Pages use `force-dynamic` alongside positive revalidation values. Installed Next.js documentation states this mode forces uncached page fetches. Live homepage headers also showed private/no-store rendering. | Resolve caching deliberately; do not assume the advertised five-minute/30-minute caches protect provider usage |
| **High** | Homepage image enrichment processes the full article collection before displaying only a small subset. | Persist enrichment during ingestion; select before enriching |
| **High** | Article validation and image enrichment fan out across external URLs without a shared concurrency budget. | Add bounded workers, deadlines and last-good content |
| **High** | Reserved push events suppress subsequent attempts even after partial or complete delivery failure. | Add resumable per-recipient delivery records |
| **High** | Daily brief has a 60-second route limit, but its delivery loop has no comparable deadline or explicit push timeout. | Move delivery into durable jobs |
| **High** | Full-time matching hardcodes season `20262027`, Leeds provider ID and Premier League identity. | Introduce season/competition configuration and provider mappings |
| **Medium** | Each YouTube item receives a `Leeds United` tag before the relevance filter checks those tags. | Validate relevance using actual source content or explicitly approve whole-channel inclusion |
| **Medium** | Non-transfer videos are labelled “Highlights”, including discussions, streams and unrelated uploads. | Use accurate content types |
| **Medium** | Missing YouTube credentials activate seeded demonstration videos even in production. | Production should show a controlled unavailable state |
| **Medium** | Live transfer articles default to “Rumour”; category chips are `<span>` elements, not filters. | Implement real classification/filtering or simplify the presentation |
| **Medium** | BBC articles without parseable dates receive the current time. | Preserve an unknown date rather than manufacture freshness |
| **Medium** | URL/image caches retain errors without expiry and are isolated to individual processes. | Use bounded TTL caches and recover from transient failures |
| **Medium** | Article-rating reads return successful-looking zero counts when storage fails. | Distinguish unavailable data from zero votes |
| **Medium** | `/ad-preview` is publicly accessible and indexable. | Restrict it and add noindex |
| **Medium** | `/audio` is missing from the sitemap. Sitemap dates reflected the September deployment rather than content changes. | Correct route coverage and meaningful modification dates |
| **Medium** | React hydration error #418 occurred on fresh homepage loads and on `/media`. | Reproduce in staging; relative-time rendering is a plausible contributor, not a confirmed root cause |
| **Medium** | Video modal remained open after Escape; source lacks focus trapping and an accessible modal name. | Implement complete keyboard/dialog behaviour |
| **Low** | Tracked `public/` files include Illustrator, Photoshop and temporary design assets. | Remove unnecessary public source assets after approval |
| **Low** | The audio asset is approximately **20.7 MB** in WAV format. | Offer compressed delivery while retaining the original master privately |

Key evidence: [news conversion](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/lib/content.ts:443), [video tagging](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/lib/youtube.ts:248), [production video fallback](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/lib/youtube.ts:338), [transfer component](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/components/TransferCentre.tsx), [season restriction](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/lib/fullTime.ts:100).

**Design, accessibility and performance**

The blue/yellow identity, article cards and responsive layouts are reusable. No horizontal overflow was observed at the inspected 1440-pixel and 390-pixel widths.

However, the first visit displayed a large merchandising overlay. After dismissal, the fixture popup still obscured substantial content, especially on mobile. The measured mobile header was approximately 199 pixels high. These compete with the content rather than support the intended premium experience.

Other issues include truncated leading headlines, small low-contrast metadata, repeated generic “Read” links, and the absence of clear News and Transfers destinations in primary navigation. Reduced-motion styling and several labelled controls are positive foundations.

Browser measurements were a **single unthrottled diagnostic sample**, with analytics and service workers blocked:

| Page / viewport | Observed LCP | Observed layout-shift sum |
|---|---:|---:|
| Home, desktop | 4.78 seconds | 0.338 |
| Home, mobile width | 3.88 seconds | 0.242 |
| Media, desktop | 3.13 seconds | 0.347 |
| Audio, desktop | 0.39 seconds | 0.000 |

The shift calculation is a diagnostic sum, not a certified Core Web Vitals session-window measurement. These are not field percentiles or Lighthouse scores. INP, real mobile hardware performance and long-term availability were not measured.

**SEO and analytics**

Verified positives include page titles, descriptions, canonical URLs, Open Graph/Twitter metadata, HTTPS, a working robots file and sitemap.

Gaps:

- No JSON-LD structured data was observed on the six public pages.
- The current product offers little original, persistent content for search discovery.
- The archive has no persistent article history.
- `SafeImage` lazy-loads every image, including the hero, without responsive image variants.
- Google Analytics loads in production without an application consent gate.
- Google Analytics and Vercel Analytics integrations exist, but receipt and quality of analytics data were not verified.
- Search Console account ownership and submissions are unknown; absence of a source-level verification tag does not rule out DNS verification.

**No traffic, geography, returning-visitor or revenue figures are available.** The approximately **92 Instagram followers** are owner-provided information. The two push subscriptions are not a proxy for website audience size.

**6. Security and licensing risks**

**Security**

| Priority | Finding and evidence | Qualification / action |
|---|---|---|
| **Critical** | `next@16.2.9` and `sharp@0.34.5` match current advisories, including critical image-processing issues. | Confirm production versions and remediate against all current advisories. No exploitation was attempted |
| **High** | App Router and Server Actions are present, matching the applicability described in a published Next.js denial-of-service advisory. | Treat dependency remediation as urgent |
| **High** | Local admin password is predictable and matches non-secret project text. | Value withheld. Production reuse was not tested |
| **High** | Admin cookie is a deterministic password-derived token. The browser expires it after eight hours, but server validation checks no issuance/expiry time. | A copied token remains valid until password rotation; replace with revocable expiring sessions |
| **High** | No application login throttling, individual administrator identity or MFA was found. | Harden administrative access; hosting-level controls remain unknown |
| **High** | Rating migration permits broad anonymous reads/writes and updates without row ownership. Browser-generated visitor IDs are replaceable. | Unsuitable for trustworthy competition scoring or supporter identity |
| **High** | Advertising migrations do not enable RLS. | Actual production grants/RLS were not available through the limited REST inspection; verify before assuming exposure or safety |
| **High** | Public push registration accepts arbitrary HTTPS endpoint hosts and has no application rate limiter. | Potential stored outbound-request abuse and subscription flooding; exploitability was not tested |
| **Medium** | HTML5 ZIP extraction limits compressed input to 10 MB, but lacks an expanded-size/file-count ceiling before extraction. | Add decompression limits and isolate creative execution |
| **Medium** | CSP allows inline scripts, eval and broad HTTPS connections. | Tighten progressively; it currently provides limited script containment |

The dependency lookup also returned advisories for several build-tool dependencies. These require maintenance, but their presence does not establish remotely reachable production vulnerabilities. The Windows-specific Next.js advisory, for example, should not be represented as a proven Vercel exposure.

Primary security references: [Next.js Server Action advisory](https://github.com/vercel/next.js/security/advisories/GHSA-p3m5-59mp-jv5r), [Next.js image-processing advisory](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw).

Local evidence: [admin authentication](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/lib/admin/auth.ts:16), [rating policies](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/supabase/migrations/005_article_ratings.sql:45), [push validation](/Users/brettinman/Desktop/Clubwire_Leeds/leedswire/src/lib/pushValidation.ts:20).

Positive controls include HttpOnly/Secure/SameSite admin cookies, timing-safe password comparisons, protected administrative routes, bearer authentication for cron jobs, restricted push tables in migrations, same-origin notification navigation, security headers and sandboxed advertising iframes.

No tracked environment files were found. A comparison against locally configured secret values found no matching API/service/private-key values in current tracked files. This was **not** a complete historical Git or deployed-bundle secret audit.

**Content and licensing**

The most immediate content issue is that article summaries are not consistently bounded before delivery. A homepage card contained approximately **460 words of publisher text** in the DOM. CSS clipping hides the excess visually but does not remove it from the delivered document.

No licence register or agreements were found for publisher text, images, club marks, audio or football data. Internal configuration flags such as `approved: true` are not evidence of permission.

| Area | Risk and required decision |
|---|---|
| RSS aggregation | Confirm each publisher’s commercial permissions, permitted excerpt length, attribution, image rights and caching conditions |
| BBC scraping | Published BBC terms distinguish commercial metadata/feed use and permissions; do not assume headline attribution clears the present scraper |
| Publisher images | Hotlinking or extracting an Open Graph image does not establish permission for reuse |
| YouTube | Retain official embeds; embedding permission does not permit downloading and republishing footage in LeedsWire reviews |
| Club crests/player imagery | Obtain appropriate rights or use original neutral graphics; provider access does not necessarily include image rights |
| Football-style cards | Use an original visual system and verified statistics; distinguish editorial ratings from measured statistics |
| Audio track | Confirm composition, recording, voice and sample rights for website, social and commercial use |
| AI presenter | Establish licensed visual/voice inputs, clearly identify the fictional presenter and use required synthetic-media disclosures |
| White-label products | Confirm sublicensing and redistribution rights independently of ordinary website display rights |

BBC’s published terms require permission for business RSS use and licensing for business metadata use. Current LeedsWire permission remains unknown. [BBC terms](https://downloads.bbc.co.uk/usingthebbc/bbc_terms_of_use_19September2022english.pdf).

**Privacy**

No privacy/cookie pages or footer links were found. The system handles push endpoints and keys, device metadata, notification preferences and potentially visitor-linked article votes.

Before accounts or newsletters, establish privacy notices, retention/deletion rules, processor records, appropriate consent controls and account deletion. The UK statistical-analytics exception is limited; it is not a blanket exemption for advertising or visitor tracking. [ICO guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/).

For Australian commercial email, record consent, identify the sender and provide functioning unsubscribe handling. [ACMA guidance](https://www.acma.gov.au/avoid-sending-spam).

**7. Current operating costs and infrastructure resilience**

**The actual monthly operating cost cannot be verified from available evidence.**

| Service | Evidence | Current cost status |
|---|---|---|
| Vercel | Confirmed live host; frequent scheduler activity exists | Plan, invoice and usage unknown |
| Supabase | Live advertising and notification records verified | Plan, compute, storage and egress charges unknown |
| Footballdata.io | Active integration; September documentation recorded a free 2,000-request allowance | Historical evidence only; current account tier unknown |
| YouTube Data API | Configured and functioning | Project quota/usage dashboard unavailable |
| Domain | `www.leedswire.com` active | Registrar and renewal cost unknown |
| Analytics | GA and Vercel integrations present | Paid add-ons and account settings unknown |
| Advertising/affiliate services | Active creatives and Impact verification metadata | Partnership approval, earnings and commissions unknown |

Vercel’s current Cron documentation restricts Hobby jobs to daily execution. The configured three-minute monitor requires a compatible paid plan or a separate scheduler. Running jobs alone do not identify the invoice or caller. [Vercel cron limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing).

**Backup and disaster recovery — High priority**

No repository evidence established scheduled independent backups, storage backups, restore exercises, recovery objectives or an incident runbook.

Supabase documents daily database backups for paid plans, but those backups **do not include stored media objects**. Account settings must be inspected before crediting LeedsWire with that protection. [Supabase backups](https://supabase.com/docs/guides/platform/backups).

Principal failure dependencies are:

- One application deployment and database project.
- One official fixture HTML structure.
- One result provider for automated full-time detection.
- External publishers during page preparation.
- A shared administrative credential.
- Unverified recovery access to hosting, domain and provider accounts.

Recommended initial recovery targets are **24 hours maximum data loss and four hours restoration time**, subject to owner approval. Competition/payment data would need tighter requirements.

**8. Retain, improve, replace or remove recommendations**

| Decision | Components / functionality | Reason |
|---|---|---|
| **Retain** | Next.js, React, TypeScript, Supabase | Appropriate foundation; no evidence supports a wholesale rewrite |
| **Retain** | Brand identity, cards, page shell, responsive layouts | Useful assets that can be refined |
| **Retain** | Advertising placement model and administrative concepts | Considerable existing functionality |
| **Retain** | Notification matching rules, uniqueness constraints and regression cases | Good defensive logic |
| **Improve** | News ingestion, relevance, deduplication and excerpts | Preserve aggregation while reducing fragility and rights exposure |
| **Improve** | Media navigation, classification and failure presentation | Correct relevance and misleading labels |
| **Improve** | SEO, image delivery, typography and accessibility | Supports the premium mobile-first direction |
| **Improve** | Advertising reporting, disclosure and performance limits | Needed for sponsorship sales and measurement |
| **Replace** | Shared-password authentication and static session tokens | Supports secure owner/admin operations |
| **Replace** | Request-time scraping as the primary content pipeline | Persist verified content before visitor requests |
| **Replace** | Broadcast reservation without resumable delivery | Required for dependable unattended operation |
| **Remove or restrict** | Public ad diagnostics, production demo fallbacks, public design originals | Avoid unnecessary exposure and misleading content |
| **Reduce** | Automatic promotional and fixture overlays | Recover attention and mobile usability |

For the design brief, retain LeedsWire’s identity but adopt a quieter layout: compact navigation, strong editorial hierarchy, readable metadata, restrained yellow accents, predictable advertising space and a persistent match summary instead of competing popups.

**9. Recommended LeedsWire 2.0 architecture**

Use a **modular application with one primary database and one durable workflow system**.

| Component | Recommended responsibility |
|---|---|
| Next.js web application | Public pages, PWA, account interfaces and administration |
| Supabase Postgres/Auth | Supporter identity, permissions and structured application data |
| Ingestion workers | Fetch providers, normalise records, record provenance and preserve last-good data |
| Durable workflows | Games, result reconciliation, scoring, video production, newsletters and distribution |
| Object storage | Original branded assets, generated video masters and exports |
| Versioned application API | Shared web/native behaviour without exposing service credentials |
| Operational dashboard | Exceptions, source freshness, job outcomes, publication receipts and spend |

Core records should include:

- Clubs, competitions, seasons, players, aliases and provider identifiers.
- Fixtures, events, lineups, appearances and scoped statistics.
- Source provenance, licensing restrictions and correction history.
- Game definitions, immutable daily versions, attempts and scoring rules.
- Predictions, kickoff locks, player ratings and scoring adjustments.
- Users, streaks, league memberships and invitation controls.
- Review scripts, evidence references, video assets and publication receipts.
- Jobs, attempts, recipient delivery records and cost reservations.

Important design rules:

1. Keep answers and score calculation server-side.
2. Generate games from verified records; use language models for phrasing where useful.
3. Store dates in UTC and define the competition day explicitly, initially Europe/London.
4. Reconcile corrected results through versioned scoring adjustments.
5. Give every publication a unique content/platform/account identity.
6. Recover uncertain publishing outcomes by checking platform state before retrying.
7. Reserve expected spend atomically before paid generation.
8. Keep provider replacement possible through adapters and stable internal IDs.

Do not introduce Kubernetes, multiple databases or extensive microservices at this stage.

For native apps, first establish retention through the web/PWA product. Apple specifically expects more than a repackaged website or collection of aggregated links. [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).

For white-label licensing, make club identity, branding and provider mappings configurable now. Full tenant isolation, billing and customer administration should follow demonstrated demand.

**10. Recommended football data sources**

The existing integration is **Footballdata.io**, which is a different provider from **football-data.org**.

| Provider | Verified public offering | Recommendation |
|---|---|---|
| **API-Football** | Pro advertised at **US$19/month**, 7,500 requests/day; includes fixtures, events, lineups and player/statistics endpoints | Preferred low-cost candidate for a coverage pilot |
| **Footballdata.io** | Starter advertised at **US$19/month**, 100,000 requests/month and commercial use; Pro **US$49/month**, 300,000 requests/month and richer statistics | Retain existing adapter while validating suitability |
| **Sportmonks** | Starter **€29/month**, five leagues, 2,000 calls per entity/hour; older historical access is an additional purchase | Strong comparison candidate if coverage justifies cost |
| **Stats Perform / Opta** | Commercial licensing and historical products; pricing by enquiry | Consider for gaps that cheaper sources cannot reliably cover |

Sources: [API-Football pricing](https://www.api-football.com/pricing), [Footballdata.io plans](https://footballdata.io/), [Sportmonks pricing](https://www.sportmonks.com/football-api/plans-pricing/), [Opta licensing](https://www.statsperform.com/faqs/stats-perform-faqs-pricing-licensing/).

**Commercial permission remains product-specific.** API-Football’s terms contemplate websites, applications and fantasy games, prohibit unauthorised data resale, and do not grant blanket rights to third-party imagery. Footballdata.io distinguishes commercial use and raw API resale. Sportmonks’ published terms also contain restrictions and disclaim image ownership; obtain written confirmation for the proposed use. [API-Football terms](https://www.api-football.com/terms), [Footballdata.io terms](https://footballdata.io/terms/), [Sportmonks terms](https://www.sportmonks.com/terms-of-service/).

The existing full-time documentation records historical provider kickoff discrepancies of approximately **23 and 53 hours**. Those are September observations, not newly verified current errors. They justify a provider comparison rather than unquestioned reliance on the current integration.

Before selection, validate:

- Leeds coverage across Premier League, Championship and relevant cups.
- Actual historical seasons and starting-XI completeness.
- Scorers, substitutions, own goals, extra time and penalties.
- Postponements, late kickoff changes and result corrections.
- Statistical definitions and player identity consistency.
- Rights for games, monetised videos, newsletters, persistent archives and white-label delivery.
- Retention/export rights after ending a subscription.

**Historical database requirement**

Missing XI is likely the hardest data problem. Historical results alone do not establish starting lineups or player appearances.

Each usable historical fact should carry its source, competition/season scope, verification status and correction history. Ambiguous matches should be withheld from games. Begin with a defined, demonstrably complete era rather than claiming all-time coverage.

**Existing feed assessment**

All six RSS feeds returned HTTP 200 with parseable items in one direct sample:

| Feed | Items observed |
|---|---:|
| Leeds Live | 25 |
| Yorkshire Evening Post | 5 |
| Sky Sports | 20 |
| BBC Leeds | 24 |
| MOT Leeds News | 96 |
| Leeds All Over | 10 |

This demonstrates availability at inspection, not contractual reliability or commercial permission.

The live news archive contained 124 article links with **no exact duplicate URLs** in that sample. Cross-publisher story duplication remains possible. The transfer page deliberately repeats featured stories in its main list.

Official Leeds news ingestion is explicitly disabled. BBC Premier League ingestion and MOT’s additional homepage retrieval depend on HTML structure. Their failure modes should be monitored independently.

**11. Automation feasibility and estimated future operating costs**

| Capability | Feasibility | Required controls |
|---|---|---|
| Daily quizzes and Guess the Player | High with verified data | Unique correct answer, valid distractors, provenance and repeat avoidance |
| Missing XI | Conditional | Complete verified historical lineups |
| Fixtures/results/scorers/statistics | High with suitable provider | Freshness checks, identity matching and correction handling |
| Predictions/leaderboards | High | Authenticated submissions, server-enforced lock times and auditable scoring |
| Supporter ratings | High | Eligibility, duplicate/abuse controls and clear aggregation rules |
| Original review scripts | High for constrained factual formats | Every factual claim grounded in stored evidence |
| Consistent AI presenter | Technically feasible; quality unproven | Fixed identity/voice, pronunciation dictionary, duration and output validation |
| Social publishing | Officially supported | Account permissions, tokens, processing-status checks and publication reconciliation |
| Newsletters/graphics | High | Consent, unsubscribe handling, licensed assets and deterministic templates |
| Under one hour weekly maintenance | Unproven | Reliable exception handling and measured operating history |

A second language model agreeing with a script is not fact verification. The validator must compare names, scores, scorers and statistics against the verified match record.

For the fictional blonde Australian presenter, establish one approved visual identity, a licensed Australian voice and a bounded editorial style. Render the same original master for multiple channels. Do not depend on recreating the character independently for every match.

**Official publishing constraints**

- **Instagram:** professional accounts are supported; access tokens and publishing permissions are required. The documented limit is 100 API-published posts per rolling 24 hours. Media must be accessible to Meta during processing. [Instagram publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing).
- **Facebook:** the Reels API publishes to Pages. It requires a suitable Page token and permissions including `pages_manage_posts`; the documented limit is 30 API-published Reels per rolling 24 hours. [Facebook Reels API](https://developers.facebook.com/documentation/video-api/guides/reels-publishing).
- **YouTube:** authenticated video upload is supported. Current documentation lists a separate upload allowance of 100 calls/day. Google removed the former unverified-project private-upload restriction on 2 November 2026; do not plan around the older rule. OAuth and policy obligations remain. [Upload API](https://developers.google.com/youtube/data/reference/rest/v3/videos/insert), [revision history](https://developers.google.com/youtube/data/revision_history?hl=en).

Permission review requirements depend on whether the application serves only the owner’s accounts or external customers. White-label distribution increases that burden.

**Illustrative monthly launch budget**

Assumptions: one application, one database, modest traffic, up to eight 60-second reviews monthly, 25% additional rendering allowance, and a small newsletter audience. Conversion uses **A$1.60 per US$1 as a planning assumption**, not a current exchange-rate quote.

| Item | Basis | Monthly A$ |
|---|---|---:|
| Vercel Pro | US$20 base | 32 |
| Supabase Pro | US$25 starting configuration | 40 |
| API-Football | US$19 plan | 30 |
| Durable workflow service | Trigger.dev US$10 plan | 16 |
| Script generation/validation | Planning allowance | 16 |
| Presenter video | 10 generated minutes × US$2.31 | 37 |
| Newsletter | Resend marketing free tier, subject to eligibility | 0 |
| Storage, delivery and independent backup | Planning allowance | 8 |
| Monitoring | Planning allowance | 10 |
| Domain renewal reserve | Planning allowance | 3 |
| **Subtotal** | | **192** |
| **Contingency** | | **35** |
| **Planning total** | | **A$227/month** |

Price references: [Vercel](https://vercel.com/pricing), [Supabase](https://supabase.com/pricing), [Trigger.dev](https://trigger.dev/pricing), [HeyGen API rates](https://help.heygen.com/en/articles/10060327-heygen-api-pricing-credits-explained), [Resend marketing](https://resend.com/products/marketing-emails).

HeyGen’s cited rate is for an Avatar IV photo-avatar API route. The required appearance, voice quality and commercial account terms still need validation. Its free-plan outputs are not commercially licensed under the published terms. [HeyGen terms](https://www.heygen.com/terms).

**Budget conclusion:** below A$250 is plausible, but tight. Taxes, exchange movements, extra compute, paid newsletter growth or higher-quality video requirements may exhaust the margin. Thirty monthly one-minute videos at the same assumptions would add roughly A$102 compared with the eight-video model.

Excluded: development, legal advice, historical research/import fees, photography/music licences, initial presenter creation, advertising acquisition, app-store costs and payment processing.

Spending controls should include daily/monthly generation caps, maximum retries, per-job reservations, provider quota checks, alerts before limits and a kill switch. Failed validation should delay publication rather than trigger unlimited paid regeneration.

**Commercial readiness**

| Opportunity | Assessment |
|---|---|
| Website advertising | Existing placements are useful. Improve UX, reporting, consent and content quality before pursuing scale |
| Sponsored games | Promising once repeat play and audience engagement are demonstrated |
| Sponsored match reviews | Feasible with reliable delivery, brand approval rules and clear sponsorship disclosure |
| Merchandise affiliates | Creatives already exist; verify programme approval, tracking, geographic eligibility and permitted assets |
| YouTube monetisation | A later-stage opportunity; no qualifying audience evidence is available |
| Premium membership | Requires distinctive benefits, accounts, billing, entitlements and support |
| White-label licensing | Requires tenant isolation, support arrangements and explicit data/media redistribution rights |

YouTube monetisation is not guaranteed merely because AI videos are original in appearance. Its policies exclude certain repetitive, mass-produced and reused content. Full advertising eligibility normally requires 1,000 subscribers plus the qualifying watch-time or Shorts-view threshold. [YPP eligibility](https://support.google.com/youtube/answer/72851), [monetisation policies](https://support.google.com/youtube/answer/1311392?hl=en-EN).

A realistic synthetic presenter should carry appropriate AI disclosure; disclosure alone does not disqualify monetisation. [YouTube disclosure guidance](https://support.google.com/youtube/blog/424874071/updates-to-ai-content-disclosure-and-labels?hl=en).

The revenue objective needs audience validation. Illustrative arithmetic—not forecasts—shows the scale:

| Assumed model | A$2,000/month | A$5,000/month |
|---|---:|---:|
| A$10 net advertising revenue per 1,000 pageviews | 200,000 pageviews | 500,000 pageviews |
| A$5 monthly membership, before fees/tax | 400 paying members | 1,000 paying members |
| A$10 affiliate commission per sale | 200 sales | 500 sales |

Direct sponsorship could require fewer customers, but acquiring and retaining sponsors involves human commercial work. The one-hour target should distinguish routine platform maintenance from sales and business development.

**12. Prioritised development roadmap**

| Stage | Priority | Work | Completion gate |
|---|---|---|---|
| **A. Stabilise** | Critical / High | Dependency remediation, admin security, live RLS review, endpoint abuse controls, backup verification | Documented security checks and successful isolated restore |
| **B. Establish content rights and data** | High | Publisher permissions, provider comparison, persisted ingestion, provenance, historical coverage boundary | Licensed dataset passes agreed completeness/accuracy checks |
| **C. Refine the current product** | High / Medium | Caching, relevance, excerpts, navigation, overlays, hydration, images, privacy and SEO | Reliable mobile journeys and measured performance improvement |
| **D. Launch accounts and one daily game** | High | Authentication, server scoring, streaks, basic leaderboard and exception dashboard | No client answer leakage; repeatable scoring and measured return visits |
| **E. Build matchday engagement** | High | Fixtures/results/scorers, prediction locks, supporter ratings and correction handling | Auditable match lifecycle and scoring |
| **F. Pilot LeedsWire Review** | High | Presenter, evidence-backed scripts, video validation, archive and social adapters | Several consecutive matches complete correctly with bounded cost |
| **G. Expand retention and monetisation** | Medium | Newsletter, sponsorship reporting, private leagues and additional games | Demonstrated engagement and acceptable owner workload |
| **H. Expand distribution/licensing** | Low initially | Native apps and multi-tenant white-label product | Proven demand, unit economics and sublicensing rights |

The full automation acceptance gate should include approximately 30 days of observation: no duplicate publishing, recoverable interrupted jobs, visible stale-data handling, spend within budget and recorded owner maintenance below the target.

**13. Missing information and decisions requiring owner approval**

No implementation approval is being requested within this audit. The following are inputs and decisions for the next phase.

| Missing information | Why it matters |
|---|---|
| Vercel/Supabase/provider invoices and usage | Establish actual operating cost and capacity |
| Production deployment commit, runtime and dependency versions | Match repository findings to production precisely |
| Live database policies/grants and storage permissions | Confirm the migration-level security risks |
| Backup settings, retention and restoration evidence | Establish recoverability |
| GA, Vercel Analytics and Search Console reports | Assess traffic, geography, retention and search opportunity |
| Publisher, image, audio and affiliate agreements | Establish monetisation rights |
| Historical coverage period and game rules | Define the required dataset |
| Instagram account type, Facebook Page and YouTube ownership/access | Establish publishing eligibility |
| Business jurisdiction, entity and intended age groups | Set privacy, competition and commercial requirements |
| Current owner workload and support expectations | Define the automation baseline |

Owner decisions should cover:

1. Launch scope: one strong daily game and matchday engagement versus all game formats together.
2. Approved provider and historical-data coverage.
3. Presenter identity, voice, humour boundaries and disclosure.
4. Maximum monthly spend and behaviour when limits are reached.
5. Whether uncertain content is delayed, skipped or manually reviewed.
6. Account model, private-league moderation and retention rules.
7. Whether predictions remain free entertainment without prizes or wagering.
8. Commercial priorities and acceptable advertising density.
9. Recovery objectives and responsibility for exceptional incidents.
10. Timing of native apps and white-label investment.

Access limitations remain: no hosting billing console, analytics reports, Search Console account, full database security catalogue, verified backup inventory, social account permissions or commercial contracts were available. Browser testing used Chromium and mobile-sized viewports, not physical iOS/Android devices. No production write paths, load tests or vulnerability exploits were exercised.

**14. Overall platform readiness score**

**42/100 for the proposed LeedsWire 2.0 operating model.**

This is an evidence-weighted judgement, not an industry certification or a probability of commercial success.

| Dimension | Score | Supporting evidence |
|---|---:|---|
| Architecture and maintainability | 12/20 | Suitable stack and reusable modules; request-time fetching and hardcoded boundaries need improvement |
| Content and football data | 6/15 | Working current feeds; no verified historical database or demonstrated rights coverage |
| Automation and operations | 6/20 | Real scheduled delivery and duplicate prevention; no durable completion, general recovery or spend engine |
| Security and privacy | 3/15 | Useful baseline controls; dependency, authentication, permissions and privacy gaps |
| UX, performance and SEO | 8/15 | Functional responsive pages and metadata; overlays, shifts, hydration and discovery weaknesses |
| Commercial readiness | 7/15 | Existing advertising infrastructure; audience economics, permissions and repeatable revenue unverified |
| **Total** | **42/100** | **Useful foundation; substantial work remains before unattended commercial operation** |

**Phase 1 is complete. No implementation has been started.**
