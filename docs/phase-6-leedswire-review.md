# Phase 6 — The LeedsWire Review

25 November 2026 · Local owner acceptance candidate · Baseline `224f68f` · Branch `phase-6/leedswire-review`

**The public Review page and manual publishing workflow are implemented locally.** The presenter, real scripts and finished videos remain owner-produced. No automated AI writing, video generation, social publishing, production changes, merge, push or deployment occurred. Additional expenditure: **A$0**.

## 1. Implemented functionality

### Public page

`/review` displays **The LeedsWire Review** with the requested tagline: **90 minutes of football. 60 seconds of Aussie banter.**

The latest approved review leads with a restrained 9:16 player beside its title, description, match date, competition, teams, score, goalscorers and goal times. Extra time and penalties remain distinct. Expandable match figures show available verified statistics; a link opens the corresponding Matchday record. The archive is ordered by match date, newest first, with season filtering and selection of earlier reviews.

The design reuses the approved locally hosted Manrope font, platinum background, white surfaces, deep Leeds blue, yellow accents and unchanged official LeedsWire icon. Desktop video dimensions are 288 × 512px; smaller screens use a 248px-wide player. The original text-based cover is a placeholder, not a fabricated presenter image. An optional owner-supplied thumbnail replaces it.

The fictional AI-generated presenter disclosure is always visible. The name, introductory description and profile image are configurable. The owner establishes the blonde Australian female character, voice and humour externally; no presenter identity or production service was generated or activated here.

### Administrator workflow

The existing read-only Matchday summary screen links to `/admin/matchday/reviews`. The new studio supports:

1. Selecting an existing completed fixture and viewing its associated facts, figures and prepared structured summary.
2. Copying confirmed structured information for manual use in ChatGPT. A selectable text fallback remains available if clipboard access fails.
3. Entering a title, description and completed script. Scripts stay private. A word count helps preparation; timing is checked in the finished video.
4. Adding a supported HTTPS YouTube watch, Shorts, embed or `youtu.be` URL and an optional HTTPS/local-asset thumbnail URL.
5. Previewing without publishing, then explicitly approving and publishing the saved review.
6. Editing a private draft, publishing an approved replacement, or unpublishing while retaining the draft.
7. Updating the presenter name, image URL and introduction.

The initial implementation uses the brief’s **YouTube URL option**, rather than a direct file-upload pipeline. Finished videos are uploaded manually to the owner’s YouTube channel. Profile and thumbnail images use supplied URLs or existing `/images/` assets; this phase adds no media-upload storage service.

### Publication and data integrity

Match facts are joined by the existing canonical fixture ID; they are not copied into manual form fields. One review record per fixture prevents duplicates. Draft and published content are separate snapshots, so saving changes never silently alters a live review. Optimistic versions reject conflicting edits from another browser session.

Publishing requires an explicit approval, a saved script and video ID, confirmed current match facts, a valid prepared summary and the existing data-permission checks. The public API never returns scripts or drafts. On the next read, a corrected/unconfirmed/conflicting match withholds its previously published video and flags it in the studio. The owner must review, save and approve the current revision again. Permission withdrawal also removes affected public content.

The archive changes immediately on the next request. Already-open public pages refresh every 60 seconds while visible and on return to the tab. This does not generate scripts, videos or supporter notifications.

## 2–4. Screenshots and responsive previews

[Open the screenshot gallery](phase-6-evidence/index.html).

| View | Screenshot |
| --- | --- |
| Public review, 1920 × 1080 | [Desktop](phase-6-evidence/review-1920.png) |
| Public review, 1440 × 900 | [Desktop](phase-6-evidence/review-1440.png) |
| Public review, 834 × 1194 | [Tablet](phase-6-evidence/review-834.png) |
| Public review, 390 × 844 | [Mobile](phase-6-evidence/review-390.png) |
| Public review, 320 × 720 | [Small mobile](phase-6-evidence/review-320.png) |
| Administrator studio | [Desktop](phase-6-evidence/studio-desktop.png) · [Tablet](phase-6-evidence/studio-tablet.png) · [Mobile](phase-6-evidence/studio-mobile.png) |
| Private review preview | [Desktop](phase-6-evidence/studio-preview-desktop.png) · [Mobile](phase-6-evidence/studio-preview-mobile.png) |

Screenshots use clearly labelled synthetic matches and demonstration copy. Two published demonstration entries and one draft show the workflow. Their demo player explicitly states that no presenter video has been supplied. The page does not pretend that these are real reviews or current results. Real game records remain separate.

## 5. Video hosting recommendation

**Use the owner’s existing YouTube channel initially.** The implementation stores only the video ID and editorial metadata, avoiding new binary storage, video transcoding, upload APIs and a second media-hosting subscription.

Choose public visibility for channel discovery, or unlisted for sharing by link without normal channel/search listing. Unlisted is not private: people with the link can reshare it. [YouTube privacy settings](https://support.google.com/youtube/answer/157177?hl=en).

Enable embedding and check the finished video while signed out. Age restrictions or disabled embedding can prevent on-site playback. The page includes a Watch on YouTube fallback and preserves the origin Referer needed by YouTube. [YouTube embedding guidance](https://support.google.com/youtube/answer/171780?hl=en).

The player uses `youtube-nocookie.com`, loads only after the viewer requests it, and has `autoplay=0` with inline mobile playback. Privacy-enhanced mode does not mean no third-party processing after loading. Optional external images can load before the player. The vertical player exceeds YouTube’s minimum 200 × 200 viewport; actual source-video orientation and 45–60 second duration still require owner checking. [YouTube player parameters](https://developers.google.com/youtube/player_parameters).

No YouTube Data API key, upload OAuth flow or API quota allocation was added. Real-video availability, playback, captions, age restrictions and the owner’s channel permissions are **NOT VERIFIED** because no finished owner video was supplied. Browser embedding tests use intercepted frames; they do not claim successful decoding or playback from YouTube.

## 6. Validation

| Check | Result |
| --- | --- |
| Full isolated browser regression | **PASS — 168 passed, 0 failed, 6 intentional viewport skips** |
| New review browser coverage | **18 passing cases included above** across desktop, tablet and mobile |
| Review validation, SQL, publication and recovery tests | **PASS — 13** |
| Existing Matchday domain/database/worker tests | **PASS — 17** |
| Existing Guess the Player engine/database tests | **PASS — 12** |
| Existing unit/service tests | **PASS** |
| Security boundary checks | **PASS — 51** |
| Existing database security/recovery checks | **PASS — 335** |
| Production build / TypeScript | **PASS — Node.js 24, unchanged dependency lockfile** |
| Isolated production smoke | **PASS — 16 checks** |
| Lint | **PASS — no errors; one existing unused-import warning** |
| Advertising asset checks | **PASS — 10 configured, 20 available** |

Review tests cover URL validation, bounded inputs, source permissions, anonymous/authenticated database denial, HTTP authentication/CSRF, oversized requests, stale edits, publication approval, draft privacy, canonical match association, copying, script entry, YouTube preview, replacement/unpublication, archive ordering, multiple-season filtering, correction flags, public polling and administrator session expiry. Local database restore preserves published snapshots, private scripts, versions and presenter settings.

The full suite preserves Matchday, Guess the Player, advertising, news, media, audio, notification authorization and other existing behaviour. No live supporter notification, analytics event or production write was sent. Six existing popup-animation cases are intentionally skipped for inapplicable viewports.

Review workflow tests reuse one normally authenticated session across viewports to stay within the existing owner login limit. No production or test rate limits were weakened. Testing uses Chromium desktop and device emulation, not physical-device Safari/Android. Hosted Supabase-identity browser integration was not reverified; local administration uses the existing isolated legacy session.

Evidence: [full regression](phase-6-evidence/regression.log), [review SQL/validation/recovery](phase-6-evidence/review-tests.log), [Matchday tests](phase-6-evidence/matchday-tests.log), [game tests](phase-6-evidence/game-tests.log), [source verification](phase-6-evidence/verification.json), [local preview checks](phase-6-evidence/preview-checks.json).

Reproduce using `npm run test:reviews`, `npm run test:matchday`, `npm run test:game` and the existing isolated `npm run test:stabilisation` launcher.

## 7. Outstanding production requirements

- **Owner acceptance and real content:** establish the presenter identity, consistent appearance/voice and profile image; create and approve actual scripts and videos externally; verify the real 9:16 embed, captions, duration and mobile playback.
- **Data and content rights:** the outstanding Phase 5 provider-field mapping and commercial display/storage/derived-video permissions remain separate gates. The owner must have rights to the presenter, voice, music, thumbnails and any other included material. No new crest or third-party football artwork was introduced.
- **Local candidate migration:** `017_match_reviews.sql` adds two small private tables, a permission-filtered view and a service-only RPC. It has been applied only to isolated local databases. It requires a separately approved production release, after prior Phase 3/5 migration readiness is established. No new production environment variable is required; the existing Matchday mode/source boundary is reused.
- **Recovery:** confirm hosted backups cover the complete `football` schema and test a hosted restore before enabling writes. The older Phase 2D application-only JSON export does not include these new tables. The passing local snapshot restore is not evidence of hosted backup coverage. During a future application rollback, leave the additive tables intact and preserve/export review data; do not drop them as an automatic rollback action.
- **Existing infrastructure headroom:** verify storage, request budgets and hosting headroom before activation. No extra spending has been authorized. Existing billing amounts remain unverified where evidence is unavailable.
- **Initial archive bound:** the API returns up to 200 recent eligible completed matches for administration and 200 published reviews. Extend navigation/pagination only when the archive approaches that bound.

The saved script, fixture association, publication version and approval boundary are sufficient foundations for a later automation phase. There are no speculative AI queues, social connectors or generation jobs in this implementation.

## 8. Local owner acceptance URLs

- **Public page:** http://localhost:3306/review
- **Review studio:** http://localhost:3306/admin/matchday/reviews
- **Existing prepared summaries:** http://localhost:3306/admin/matchday
- **Preserved Matchday:** http://localhost:3306/matchday
- **Preserved game:** http://localhost:3306/play/guess-the-player

Sign in at `/admin/login` using the isolated test password `e2e-admin`, then open the studio URL. This is a fake local credential, not a production login. Local publishing affects only the demo database.

Restart the isolated preview if needed:

```sh
cd /Users/brettinman/Desktop/Clubwire_Leeds/leedswire-phase6
PATH=/tmp/leedswire-phase2c-tools/node_modules/.bin:$PATH npm run dev:game -- 3306 --matchday
```

The approved Phase 5C worktree remains unchanged. **Stop here for owner acceptance testing.** No production operation is proposed by this report.
