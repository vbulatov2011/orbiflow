# Fenchel–Nielsen Telemetry Collector & Dashboard

Moved here on Sat 12 Dec 2026, at his word ("yes, [the telemetry] collector should move to Orbiflow"), from
[`animated-groups-fable`, `standalone/fenchel-nielsen-telemetry`](https://github.com/yaroslavvb/animated-groups-fable/tree/4ee71834/standalone/fenchel-nielsen-telemetry)
at `4ee71834`, which has its history until then. The Worker, its address, its database and its keys did not change. The
frozen Fenchel–Nielsen page still reports to it (`app: 'cut'`).

Cloudflare Worker + D1 backend for Fenchel–Nielsen operations and frame-skip telemetry (`fn-telemetry`).

**Two pages report here.** The frozen Fenchel–Nielsen page of `animated-groups-fable` sends `app: 'cut'` (its simplified page
`'simple'`). Orbiflow, the same page in a repository of its own since Fri 11 Dec 2026
([yaroslavvb/orbiflow](https://github.com/yaroslavvb/orbiflow)), sends `app: 'orbiflow'`, from GitHub Pages and from
its Spacesheep space. Every address and every replay command the collector writes goes by the page that sent the
episode (`pageOf`, `buildReproUrls`, `reproCliFor` in `src/stats-episodes.js`): an Orbiflow episode links to
`https://yaroslavvb.github.io/orbiflow/` and `https://spacesheep.dev/@yaroslavvb/orbiflow` and replays with
`node tools/repro-episode.mjs <id>` in that repository. His words that day: *"the telemetry links to the old
[Fenchel] Nielsen page that should be linking to the OrbiFlow page"*, then *"Yes, the report Orbiflow has a page of
its own, so the collector can link to it."* Orbiflow's builds of its first day still said `'cut'`; from its own
space they are told by the space's origin, from GitHub Pages they cannot be. `?app=orbiflow` (or `cut`) filters
every list, and the dashboard has a Page filter. The API keeps answering with the visitor's address and place: his
decision of the same day (*"The API should keep addresses and locations"*).

## Layout

- `wrangler.jsonc` — Cloudflare Worker + D1 (`DB`) + Static Assets (`public/`) configuration
- `schema.sql` — D1 schema (`devices` and `episodes` tables + query indexes)
- `src/worker.js` — HTTP API router, CORS handling, D1 ingest/query/export/delete handlers
- `src/stats.js` — payload normalization, UA/device auto-naming, summary aggregations, repro URL/markdown builders
- `src/sql-queries.js` — the reads in SQL, the summary's sessions pass (During use, driven runs) among them
- `src/interaction.js` — During use: the sessions pass's counts folded, and the reference over decoded episodes (the
  rule itself is `tools/jerk-daily/lib/interaction.mjs`, shared with the daily report)
- `src/plan.js` — the Cloudflare plan's figures (Paid by default, `CF_PLAN=free`), the storage stages, the month
- `src/ingest-guard.js` — what a report is refused, shed, sampled, thinned or cut for, before a row is written
- `src/read-guard.js` — how long a heavy read's answer stands, and what makes it new
- `src/mem-cache.js` — the answers an isolate keeps, in a budget of bytes
- `public/` — self-contained telemetry dashboard (`index.html`)
- `scripts/load-probe.mjs` — the collector under load, in one process over `node:sqlite` ("Load, limits and fallback")
- `test/worker.test.js` — unit & integration tests running against `node:sqlite` via a D1-compatible adapter;
  `test/ingest-guard.test.js` and `test/load-guards.test.js` hold the guards, `test/mem-cache.test.js` the kept answers,
  `test/page-fields.test.js` what the page sends against what comes back ("What is kept of an episode"), and
  `test/dashboard.test.js` the dashboard in a headless Chrome

## API Endpoints

- `GET /api/health` — DB health and total episode/device counts, and `cfUsage` (the same object as `/api/usage`)
- `GET /api/usage` — the plan, the day's and the month's counts against it, the database's size, and what was shed (below)
- `POST /api/ingest`, `POST /log` — ingest single episode or `{ episodes: [...] }` (`skips >= 0`, max 64 KB, `text/plain` or `application/json`; at most 24 swipes an episode and one device a request; past 10 episodes in a request the newest 10 are kept and the older cut unread, `episodesCut`; past 48 swipes the worst 48 are kept and the rest cut, `swipesCut`)
- `GET /api/summary` — KPIs, timeline buckets, `byCombo`, `byAction`, `byPrint`, `byOrbifold`, `devices`, and `sessions` (`window=1h|24h|7d|30d|all`, `device`, `host`, `app`, `sig`, `print`, `chart`, `action`, `onlySkips`, `bucketFrom`, `bucketTo`)
- `GET /api/episodes`, `GET /reports` — paginated/filtered episode list (`sort=ts|skips|delay`, `limit`, `offset`, `session`)
- `GET /api/episodes/:id` — full episode details, `reproUrls` (GitHub Pages & Spacesheep), `reproSteps`, or `?format=md` agent repro brief
- `GET /api/export` — export filtered telemetry as `?format=json|csv|md`
- `GET /agent.json`, `GET /api/agent` — self-describing machine-readable report for AI performance agents (`schemaVersion`, `service.endpoints`, `kpis`, `devices`, `breakdowns`, `hotspots`, `worstEpisodes`, `recentSkippedEpisodes` with full traces/culprits/repro URLs; supports `?deviceMatch=Pixel`, `?window=24h`, `?sig=`, `?print=`, `?top=`, `?recent=`; automated runs are left out unless `?includeAuto=1`)
- `GET /agent.md`, `GET /llms.txt` — compact Markdown summary pointing to `/agent.json` and exact CLI repro commands
- `PATCH /api/devices/:deviceId` — set or clear `{ alias }` (preserved across future ingests); takes the key (below)
- `DELETE /api/episodes?confirm=1` — delete all or filtered (`id`, `device`, `deviceName`, `beforeTs`) episodes and prune orphaned devices; takes the key (below)


## During use

The dashboard and the agent brief lead with `kpis.interaction`. The existing totals and tables keep every
matching episode. The collector applies the selected filters first. An episode qualifies if it contains input
or ends less than 60 seconds after an input episode on the same device, app and session. Without a session ID,
episodes on the same device and app share a window. An episode's end time approximates the time of the input.
Play and ambient activity alone never renew the minute. An unfocused page qualifies only when framed or being
hidden. Missing focus counts as before. Sleeping pages are excluded.

`skipRatePer1kFrames` uses the selected episodes' reported skips and frames. `blurryPct` uses the worst
reported grade per episode with frames and a known grade. Soft episodes are listed separately. Rates are null
when their denominator is zero. In exports, `fidGradeReported: false` distinguishes a missing grade from
the legacy JSON default of “sharp”. Old exports without this distinction cannot be corrected from JSON alone.
The daily report uses the same interaction rule, carries the previous minute
across the day boundary, and keeps its device-specific skip basis and exclusions.

**Driven runs** ("Automated runs" below). The agents' report counts them once, under `automated`, in the pass that
counts the sessions, and leaves them out of During use: a driver's drag is not a hand on the page, so a driven episode
is never counted there and renews no minute, even inside a person's session (`is_auto` in that pass,
`src/sql-queries.js`; the merge of Sun 13 Dec 2026 put upstream's rule and the audit's driven runs in one pass, and
`test/load-guards.test.js`, "agents' report, During use", holds it). The dashboard (`/api/summary`), `/api/export` and
`?includeAuto=1` keep the driven runs in their totals and judge them by the rule above like any other episode, so
their During use differs from the report's when a driver's hand act falls in the window.

**Three rules say whether someone was at the page**, each for its own use, and they differ on Play and on the window.
The notes reader's `presence()` (`tools/lib/notes-telemetry.mjs`, which ties his notes to the views he was on) goes by
the stamp's `tx.sinceInputMs`: an input under 5 minutes before the episode ended is a hand, whatever the action, the
episode a tab hands over as he leaves it included (a switch to another tab or app hands it over as the page is hidden,
so it says `visible: false`, which changes only the wording, `hidden`; a navigation or a reload hands it over on
pagehide, still visible in Chrome; a close was not tried, and Chrome can take a closing tab off the screen before it
unloads it, which would make it read `hidden` too); Play with no input for 5 minutes or more, or none this session, is
attended without a hand; anything else is `no-input`, nobody's. With no stamp, or a stamp without the input clock, it
goes by the action; with the clock it calls attended exactly the episodes the thinning may not touch
(`isUnattendedEpisode` false). The collector's thinning ("Thinning" below, the contract's F as amended): of a busy
stranger's device only unattended episodes are thinned, unattended being `sinceInputMs` 300,000 or more, or null, and
not Play, or with no input clock `ambient`. And During use (above): a hand act in the episode or under 60 s before it
on the same device, app and session, and watched; the agents' report (`/agent.md`, `/agent.json`) leaves driven runs
out of it, while the dashboard, the export and `?includeAuto=1` judge them by the same rule as any other episode. So
Play ten minutes after the last touch is attended for the reader, kept by the collector, and outside During use; an old
page's `ambient` episode 30 s after a drag is During use, yet on a busy stranger's device it may be among the three in
four thinned.

## What is kept of an episode

Each field the page sends is kept as its readers need it, clamped (`src/stats-ingest.js`), or left out on purpose.
`test/page-fields.test.js` holds the line: it drives the page's own logger (`src/skip-log.js`, imported from the page's
source, so this suite needs the whole repository) through a drag, skips, a pop, a near miss, three anomalies, Play
with its control and its motion step, a wheel and a zoom; posts what the logger sends; reads the episode and its swipes
back; and fails on any field lost that its list `NOT_KEPT_WHERE_SENT` does not name with a reason. Kept since Sun 13
Dec 2026:

- Play's motion step (`op: 'play-motion'`, upstream's d44d401, for his notes n-1207-221301, a Play "moving weirdly to
  the right", and n-1207-100230, "the trajectory needs to minimize jerk") keeps `maxSide`, `maxSpeed`, `maxAccel` and
  `maxJerk`: never negative, at most 1e9, three decimals. The trace kept the step without them before.
- An anomaly keeps the detector's `mode`, `emaPx`, `prevStepPx` and its flags `freezeJump`, `impulseJump`,
  `headingJump` and `sawtooth`.
- `zoom-cadence-jerk` counts as input cadence beside the drag, wheel and motion kinds (`CADENCE_JERK_KINDS`,
  `src/stats-reports.js`, in SQL, in the reference and on the dashboard); an episode without the page's skip breakdown
  lost it before.

Still left out: an anomaly's `seq`, `device.formFactor`, the GPU meter's last-sample and since-load counts and its
`timerSupported`, `diagnostics.ui.noopClicks`, `fidelity.pptEma`, a near miss's `ppt`, a cadence pop's `cv` and
`zeroFrac`, and a swipe's `ghostFrames` (a column of its own, so a migration). Not yet driven by the test: painting,
cut, unfold and zip, a dead click, script errors, long tasks, tier changes, ghosting, markers, a view switch, and the
flushes of a visit and of a hide.

## Load, limits and fallback

Written Sat 12 Dec 2026, for his ask that day to make the collector "efficient enough for wider logging" on the $5
account, so that a few dozen people cannot overload it, and to fall back gracefully when they do. Rewritten that
evening, when the page's transport (`src/skip-log-capture.js`) and the collector were made to agree on what each
answer means.

### The plan

The account is on **Workers Paid** ($5 a month), on his word of Sun 13 Dec 2026 (*"telementry is $5/month plan"*),
and Cloudflare's counts agree: 6.93 million rows read on Fri 11 Dec and 12.95 million on Sat 12 Dec (past 5 million
from the 05:00 UTC hour on), with nothing refused, where the Free plan refuses every query past 5 million rows read in
a UTC day (as on Tue 8 Dec, from 06:35 to about 17:20 UTC). (No login here has the billing scope to read the plan.) A month includes 10 million requests, 30 million CPU ms, 25 billion rows read, 50
million rows written and 5 GB of storage; more is billed, and nothing stops. The one wall is a database's size,
**10 GB**: past it every write fails. `src/plan.js` has the figures.
Until this collector the meter held every day to the Free plan's caps, so the dashboard's strip and jerk-daily's
90 % rule read 173 % on Sat 12 Dec, a day well inside the plan.

What use costs, measured by the probe below (36 devices, two of them his, each posting every 1 to 10 minutes for an
hour: 457 requests, 735 episodes kept): **14.4 rows written a request** (8.9 an episode kept: an episode and its 4
index entries, a swipe and its 2, the device's row, the meter's own row), about 1 ms of CPU a request (3 at the 95th
percentile), and **8.1 KB of storage an episode** (7.1 KB at `9cdee77`: the fields kept since, the transport stamp
among them, add about 1 KB). That hour held around the clock for 30 days is 4.7 million rows written (9 % of the
month's), 0.33 million requests (3 %), 0.4 million CPU ms (1.4 %) and **4.3 GB of storage**. **Storage is what runs
out first**: nothing deletes old episodes (the database held 78 MB on Sat 12 Dec 2026 at 19:41 his time). At that
pace (143 MB a day) the store passes the 5 GB the plan includes in about five weeks (Sat 16 Jan 2027; more is billed)
and holds 60 % of its 10 GB in about six (Sat 23 Jan 2027). **That is when his decision matters**: from then on other
people's devices are told to send one session in ten, so nine in ten of their sessions are no longer recorded. The
store then grows at about a sixth of that pace (his two devices whole, 55 of the 735 episodes, and a tenth of the
rest: 24 MB a day), so 90 % (theirs paused) comes about 18 weeks later, near week 24 (Fri 28 May 2027). (This section
said nine weeks for 90 % until the review of Sat 12 Dec 2026, which pointed out that it had kept the unsampled pace
past 60 %.) Only a rule that deletes or rolls up old episodes changes that, and that rule is his to make.

### What each answer means

`src/ingest-guard.js` has each rule with its reason. Every answer names `Retry-After` and `X-Telemetry-Sample` in
`Access-Control-Expose-Headers` (until that day a page could read neither). Two transports read them: a new page's
(`src/skip-log-capture.js` in this tree), and the one every page built before it has, which stays open in tabs: every
Orbiflow build from Fri 11 Dec 2026 until this change (its handling of answers did not change in that time), and the
frozen Fenchel–Nielsen page.

| When | The collector answers | A new page | A page built before |
|---|---|---|---|
| Stored | 200 `{ok:true, inserted}`, `X-Telemetry-Sample` (1 for his devices), and `thinned` when some were thinned (below) | counts them sent; draws its session in or out at the sample, and a session out asks again an hour on, with one episode (alone but for a marker that may join it) | keeps each episode at the sample |
| Stored, past 48 swipes in the request (an old page's batch, below) | the same 200, every episode stored, the worst 48 swipes kept, `swipesCut` the rest | counts them sent | the same |
| Stored, past 10 episodes in the request (an old page's queue, below) | the same 200, the newest 10 episodes stored and the older cut unread, `episodesCut` their number | never sends more than 5 | takes the request as stored; the older episodes are lost, and counted |
| An `Origin` that is not his. His hosts, `spacesheep.app` and its frames, `localhost`, a one-label name (`intel`, `mini`), `*.ts.net`, `*.local`, a private or tailnet IPv4 address, and the IPv6 `::1`, `fc00::/7` and `fe80::/10` pass, and so do no `Origin` (curl, tools) and `null` (a file); any other IPv6 address does not | 403, `X-Telemetry-Sample: 0`, no `Retry-After`: the collector's one stop for good | stops for the page's life | the same |
| More than 64 KB, more than 24 swipes in an episode (wherever it stands in the request), or two devices in a request | 413, no sample | drops that batch, sends the rest | drops that batch |
| A body that does not parse | 400, no sample | a failure | a failure |
| An address (an IPv6 /64 is one) past 120 requests a minute, whatever devices it names | 202 `{ok:true, inserted:0, shed:'rate'}` and `Retry-After`, but no sample: the body is not read, so nobody knows whose device it is. Never 429 | counts them refused, waits, keeps its sample | waits, keeps its sample |
| A device past 20 requests a minute (40 at once) or 120 episodes in ten minutes, counted at each address it posts from; his twelve ids have five times both | the same 202, with the sample; `Retry-After` 60 s for each time over the rate it asked, 300 at most, and 30 at most for his ids | counts them refused, waits | waits |
| Five times over a device's rate (never one of his ids) | 429, `Retry-After: 300`, the sample | counts them refused, waits; not a failure | a failure: three in a row stop it for the page's life |
| Other people's devices while the store holds 90 % of its 10 GB, while `SAMPLE_OTHERS=0`, or for ten minutes after D1 said it was full | 202 `{ok:true, inserted:0, shed:'storage'}` (or `'manual'`, `'d1-full'`), `Retry-After: 1800`, sample 0; sample 1 to a device at his address (below) | holds every send 30 minutes, then sends one episode alone, whose answer sets the rate | stops for the page's life (a sample of 0 on a 2xx); told 1, waits 30 minutes and goes on |
| His twelve ids, in the same pause | stored, up to 1,200 episodes an hour between them (counted in D1, one count for every isolate); past it 202 `{shed:'owner-pass-spent'}`, sample 1, `Retry-After: 30` | waits 30 s | waits 30 s |
| D1 busy (overloaded, queued, a timeout) | 202 `{ok:true, inserted:0, shed:'d1-busy'}`, `Retry-After: 120` (30 for his ids), the sample | counts them refused, waits | waits |
| D1 full (`Exceeded maximum DB size`, a plan's cap) | 202 `{ok:true, inserted:0, shed:'d1-full'}`, `Retry-After: 1800` (30 for his ids), and the pause above for ten minutes | as in the pause | as in the pause |
| D1 stored the episodes and refused only their swipes | 200 `{inserted, swipesInserted:0, swipesShed:'d1-busy'}` (or `'d1-other'`), with that answer's wait and the sample. For `'d1-full'`, the pause above: `Retry-After: 1800` (30 for his ids), sample 0, and 1 to a device at his address | counts them sent, waits; for `'d1-full'` holds every send 30 minutes, then sends one episode alone, as in the pause | waits; for `'d1-full'` stops for the page's life (a sample of 0 on a 2xx), as in the pause; told 1, waits 30 minutes and goes on |
| Any other server error | 500, `Retry-After: 300` (30 for his ids), no sample | a failure that waits 300 s | a failure, waiting the longer of its back-off and 300 s |

**Failures, and what the old pages lose.** A new page counts a failure for a 400, a 500 or any status not named
above, and for a timeout or a network error while it is online (offline, it waits for the network). Three in a row
hold its sends 15 minutes; then one request goes as a probe, and a failed probe doubles the hold, 60 minutes at most.
It stops for good only on a 401, 403, 404, 405 or 410, or on a 2xx or 429 whose sample is 0 with no `Retry-After`,
which this collector never sends. A page built before stops for its life after three failures in a row (429s, 500s
and timeouts among them) and on a sample of 0 in any 2xx, and applies the sample to each episode alone. Both drop
what they log while they wait. So the collector keeps 429 for five times a rate, which an honest tab never comes near,
sheds an address or a busy D1 with a 202, and sends a sample of 0 only in a pause, where an old stranger's tab that
stops until it is loaded again gives up only what the pause meant to give up.

**An old page's batch of swipes.** A page built before sends five episodes or 28,000 bytes at a time, but while a send
is in flight its queue grows past both, and the next send takes the whole queue: five episodes of 24 swipes, 120
swipes. The collector before this audit stored such a batch whole; the audit's first caps answered it with a 413, and
the page dropped it, episodes and all. Now every episode is
stored and the request's worst 48 swipes are kept (`pickSwipesToKeep`, `src/ingest-guard.js`): by skips, then pops,
ghosting (`ghostMax`) and the longest handover (`handedMaxMs`), and among equals the newest (the later episode, then the
later swipe). Worst first, because the swipe reports are read to find the bad strokes; the cost is that the swipe
corpus leans to the worse for such a batch. Each episode that lost swipes says how many: `swipesCut` in its
diagnostics and its full record, and the answer's `swipesCut` and `/api/usage`'s `shedding.counters.swipesCut` count
them all.

**An old page's queue.** Every Orbiflow build from `3678dec` (Fri 11 Dec 2026) until this audit's page goes live holds
its queue while a request is out and then sends all of it at once, by fetch, or by beacon as the page hides or goes (a
switch to another tab or app, or a navigation, a reload or a close), where nobody reads the answer: a view switch every
450 ms behind an answer that takes 6 s makes a request of 12 episodes. (The frozen Fenchel–Nielsen page, and Orbiflow
before `3678dec`, drop a batch that comes due while a request is out, and never send more than 5.) The collector before
this audit stores such a request whole: it caps a request's bytes at 64 KB and its episodes not at all. The audit's first
caps answered more than 10 episodes with a 413, and the page dropped them all. Now the newest 10
are stored and the older are cut before a byte of them is read (`episodesToCut`, `src/ingest-guard.js`): the newest,
because the episodes are what every rate per frame is made of, which a cut by quality would move and a cut by time does
not. The first episode stored says how many were cut before it: `episodesCutBefore`, in its diagnostics and its full
record; the answer's `episodesCut` and `/api/usage`'s `shedding.counters.episodesCut` count them all. An episode of
more than 24 swipes is refused wherever it stands, the part to be cut included. `test/load-guards.test.js` runs that
transport (`test/_old-page-transport.js`, its code as it was at `579b9ad`) behind a held request, by fetch and by
beacon, and checks that every commit that changed the page's transport file from `3678dec` until this audit's page (the
first whose transport has `sampleProbeMs`) holds the same code, so a change to the old transport before this page goes
live fails there. What a request writes keeps its bound: 10 episodes and 48 swipes at most (the probe's (c) below). A
request no page sends stays a 413: an episode of more than 24 swipes, two devices, or 64 KB.

**The limits are approximate.** Cloudflare runs the Worker in several isolates, and each keeps its own counts: the
rates, an address's read budget (below), the hour of episodes that says which device is busy, the shed counters, and
the kept answers. A device or an address whose requests land on several isolates gets each limit in each of them.
The limits stop a runaway tab, not a determined attacker. Four things are D1's, one for every isolate: the meter,
every reader's hour of rows read, the pass of his ids through a pause, and the addresses his ids posted from (below).

**The sample is cooperative.** `X-Telemetry-Sample` is the share of its sessions a new page sends from then on (a page
built before: of its episodes). A session left out still sends one episode an hour, alone but for a marker that may
join it, and by fetch: the first it hands over an hour or more after its last fetch (a beacon starts no hour), never
one it hands over as the page hides or goes (that one would go by beacon, which brings back no rate). So a raised rate
reaches it within about an hour of its last fetch (up to two if the device set its clock back by less than an hour),
and that costs at most one request an hour for each session left out. Where the page hides or goes with nothing new
while that episode still waits for its batch, it goes by beacon, brings back no rate, and the next episode asks again:
one beacon at most each time the page hides or goes (`sampleProbeMs`, `src/skip-log-capture.js`; before the second
round of the audit's review a raised rate reached only the sessions begun after it). His devices: 1. Others: the
smallest of `SAMPLE_OTHERS` (1 unless set), 0.1 once the store holds 60 % of its 10 GB, and the share that brings the
month's rows written back to the included 50 million at the month's pace (never below 0.05 for that reason); at 90 %
the pause above. The 0.25 for a busy device, added earlier that day, is gone: a new page draws once a session, so that
sample kept all of a busy tab or none of it; thinning does the work now. An honest page obeys the sample. A client that
ignores it is held only by the rates, in each isolate: a device about 240 episodes in its first ten minutes and 120 in
each ten after, an address 120 requests a minute (1,200 episodes, if each names a new device).

**Thinning.** Every attended episode is stored. Of a busy device's unattended episodes the collector keeps one in four
(`THIN_RULES` in `src/ingest-guard.js`). Busy: more than 60 episodes kept in the last hour, by that id at that address,
in that isolate. Unattended (`isUnattendedEpisode`): the episode's stamp says no input came for five minutes
(`tx.sinceInputMs` 300,000 or more) or none this session (`null`), and it is not Play's (`primaryAction` `play`); an
episode with no stamp (an old page's), or with a stamp that has no input clock, when it was `ambient`. Play is watched:
he plays a view at ×4 to look for jerk (his note of Fri 11 Dec 2026, 16:12), so a tab on Play is someone there with no
hand on it. Whether the tab was visible decides nothing: the page stamps an episode when it hands it over, and the one
a switch to another tab or app hands over, as the page is hidden, says `visible: false` however recently a hand was on
it (a navigation or a reload hands its episode over on pagehide, which comes before the page is hidden, so in Chrome
that one says visible; a close was not tried, and may hide the page first; the input clock decides either way). Until
the review of Sat 12 Dec 2026 hidden was unattended, and Play like anything else; the review found the collector
thinning the episodes a switch away hands over and Play watched, which the readers of the notes
(`tools/lib/notes-telemetry.mjs`, `presence`) call attended. This amends the shared contract's F. The collector now
never thins what those readers call attended: a test (`test/load-guards.test.js`) stores every action with every stamp,
reads it back through the compact list and the full record, and holds the readers' judgement of both against what the
collector kept. The answer is a 200 whose `inserted` counts what was kept and whose `thinned` counts the rest, and
`/api/usage` counts them as `thinned`; a new page counts the whole batch as sent (`tx.sent`). What was thinned stays on
the device's record: its next kept episode carries `thinnedBefore`, how many of its episodes were thinned since the one
before (in the full record and in the compact list), so a gap in one device's episodes tells thinned from lost; when
the write that carried the count fails, the count waits for the next. `tools/notes-telemetry.mjs` prints these counts
device by device, on a line of their own and never on a view's line: a kept episode's count is of its device's
episodes, which can be another tab's of the same device or from before the note's minutes. His devices (below) are
never thinned. Thinning is cooperative too: a client whose stamps claim a hand on every episode, or that names a new
device each time, is held by the rates alone. In the probe a stranger's tab left open at 264 episodes an hour keeps 112
in its first hour and 66 in each after, and the same tab with a hand on it, on Play, or handing its episodes over
hidden two seconds after a stroke, all 264.

**His ids are public.** For everything the collector enforces, a report is his when its device id is one of the
twelve in `OWNER_DEVICE_IDS` (`src/worker.js`), and by nothing else. Those ids are in the page's source, so anyone can
post under one; such episodes are stored as his device's, and only a token the page signs (it does not exist yet)
would tell the two apart. Naming one buys five times the rates (at each address, so a stranger spends their own
buckets, never those of his tab), never a 429, never a wait over 30 s, and a share of the 1,200 episodes an hour that
pass a pause (about 9 MB an hour at most). The review of Sat 12 Dec 2026 found two worse things, both mended: a flood
under his id spent his tab's tokens until his page's transport closed for good (at minute 20.9, at 300 requests a
minute), and one post under his id made its address his for 30 minutes (29,900 episodes kept in five minutes at 95 %).

**His address, for what is cooperative.** His devices on Spacesheep take a new id in each space (each space is an
origin of its own), so they would be sampled and thinned as a stranger's. For the two things a client may obey or not
as it likes, the sample it is told and thinning, a device is also his when it posts from an address where one of his
listed ids posted in the last 30 minutes, by the collector's clock. The address is safe there and nowhere else.
Telling a device sample 1 gives it nothing a dishonest client would not take anyway, and a device left unthinned is
still held by every rate; but the rates, the 429, the waits and the pass through a pause stay with the listed id
alone, because an address that named a public id once must gain nothing a client cannot take for itself. So at 95 %
a new id at his address is paused like any other (202, `Retry-After: 1800`), told sample 1 so that an old tab of his
waits instead of stopping for good.

It is kept by the address, where a stranger can add an address but never move or age his. A post under a listed id
notes its address (an IPv6 /64 is one) in the isolate and, at most every five minutes from each isolate, in a row of
`cache_snapshots` of its own: `guard:owner-addr:` and the first 32 hex digits of a SHA-256 of the address (the address
is not written there), whose body is the time the collector received the post and only moves forward. An isolate that
did not see the post reads that one row by its primary key, at most once a minute for an address, one read shared by
the requests that wait on it; it keeps 1,024 addresses, and the row brings back one it dropped. What an isolate found
not his stays so without a read until an address becomes his somewhere: a row `guard:owner-addr-epoch` takes the time
whenever an address's row is written where it held nothing recent, and each isolate reads it at most once a minute for
all its addresses. So past 60 % of the store, where the sample is asked for every stranger, the reviewer's hour of 36
devices costs 0.18 reads an ingest (72 of the addresses' rows, 59 of the epoch, and the meter's 65), not the 1.06 it
cost without the epoch. The first form read the `devices` table's `last_ip` and `last_seen` of the twelve ids, and the
review of Sat 12 Dec 2026 (its third round) defeated it three ways: any post naming an id rewrote its `last_ip`;
`last_seen` was the page's clock kept by `MAX`, so one post with a `ts` centuries ahead left his ids never recent
again (his unlisted device then told 0.1, and 153 of its 264 episodes an hour thinned); and the isolate kept 64
addresses, which posts naming his ids from 64 others pushed out. Since then an episode's `ts` is also cut to five
minutes past the collector's clock (`EPISODE_TS_AHEAD_MAX_MS`), and a device row already set further ahead is set
right by the device's next post. A write with the key (a delete, a rename) clears the kept answers and the kept counts,
and leaves the guard's rows alone: these, the pass of his ids through a pause (`guard:owner-pass:*`) and every
reader's hour of rows read (`guard:read-rows:*`) count posts and reads, not rows. Until Sun 13 Dec 2026 it cleared them
too, and one rename made his Spacesheep ids at his address strangers for up to five minutes, gave his ids a new hour's
pass through a pause, and reset every isolate's read budget.

**Automated runs** (the page's `tx.auto`, or a HeadlessChrome, Playwright, Puppeteer, Lighthouse or PhantomJS browser)
are kept, marked (`"auto":true` in the episode's JSON), counted apart (once, in the pass that counts the sessions), and
left out of the agents' KPIs, hotspots, worst episodes and During use ("During use" above); `?includeAuto=1` puts them
back. Their swipes still count in the reports' swipe section.

**What a page says of its sending.** Each episode of a new page carries `tx`, its session's transport stamp.
`sanitizeTransportStamp` (`src/stats-ingest.js`) keeps fifteen keys, each clamped, and nothing else: `v`, `sent`,
`refused`, `failed`, `dropped`, `shed`, `circuitOpenMs`, `lastStatus`, `sample`, `sinceInputMs` (since the last
pointer, touch, wheel or key input; `null` when none came), `sinceActivityMs` (since the page last logged anything),
`visible`, `focused`, `online` and `auto`. `GET /api/episodes/:id` returns it whole; the compact list
(`/api/episodes?compact=1`) carries `auto`, `buildTs`, `ghostFrames`, `thinnedBefore` (above, where some were), and
the stamp's `sinceInputMs`, `sinceActivityMs`, `visible`, `dropped`, `failed`, `refused`, `shed` and `circuitOpenMs`.
A null `sinceInputMs` says no input came this session; a stamp with no such key says nothing of input, and the compact
list leaves the key out for it as the full record does (it wrote a null there until Sat 12 Dec 2026), so a reader
judges it by its action. A stamp of little but its clock (`{ "sinceInputMs": null }`, which a post made by hand can
send and the page never does) is in the compact list too, its clock beside a null `sinceActivityMs`, since Sun 13 Dec
2026: until then the list left out a stamp whose listed keys were all null, and a reader judged such an episode by its
action there and by its clock in the full record and the thinning.

### Reads

The heavy reads are made once for their age, however they are asked: `/api/summary`, `/api/swipes`,
`/api/swipes/corpus` and `/api/export` stand a minute, `/agent.json`, `/api/agent`, `/agent.md`, `/llms.txt` and
`/api/health` five minutes (`src/read-guard.js`). A heavy read is kept, and made, by its **canonical question**: what
its handler parses of the words, written back one way (`canonicalHeavyQuery`). `window=7D` and `days=7` are one
question, `comboLimit=900` is `comboLimit=500`, and a word that cannot change the answer is dropped (the summary has no
page, so its `limit`, `offset`, `sort` and `compact`; `top=8` on an agents' report, its default). `_fresh`, `fresh` and
words the endpoint does not read make neither a new answer nor a new key, unless the write key comes with them
(`X-Telemetry-Key`, "Keys" below); with the key a read is answered as asked. While one answer is being made, a second
request waits for it or takes the one before (`X-Telemetry-Cache: single-flight` or `stale-while-revalidate`). An
isolate keeps 64 answers at most and 24 MB of them in all (`src/mem-cache.js`), dropping the oldest first; an answer
over 2 million characters is kept only in room the budget has free. (Until that day it kept 64 answers of any size,
and 64 exports could pass the 128 MB an isolate has.)

A question that is really new (a new device, a new bucket, a new `comboLimit`) is still answered, but **every read made
afresh without the key is paid for**, in the rows D1 says it read, from two budgets:

- its address's (an IPv6 /64 is one): 2 million rows at once, 150,000 more a minute, kept in the isolate. A read takes
  its estimated cost when it starts, so a hundred asked at once do not all start on one full budget;
- every reader's, an hour: 0.6 of the plan's daily pace of rows read over 24 (20.8 million an hour on Workers Paid, so
  15 billion a month at most, inside the 25 billion the plan includes), counted in D1 so every isolate sees one count.

Past either, the read gets the answer kept for its question if there is one from the last two hours
(`X-Telemetry-Stale: 1`, `X-Telemetry-Cache: budget-kept`), or a 503 `{ok:false, busy:true}` with `Retry-After` (600 s
at most). A read with the key is never counted. The dashboard sends the key its browser holds (the one asked for at a
delete or a rename) with every read, so his reads are made afresh; without it, its `_live` check every 30 seconds reads
nothing inside the age, and one dashboard left open draws about 200,000 rows a minute while devices report, so it gets
kept answers between refills after about forty minutes. The light reads (`/api/episodes`, one episode) keep their keys,
and `&fresh=<time>` still makes a new answer there, paid from the same budget (a narrow page costs a few hundred rows).
The summary lists the devices seen in its window, 200 at most: the 50 with the most skips and the newest of the rest,
newest first (`pickSummaryDevices`, `src/stats-reports.js`). The dashboard's devices table sorts them by skips in the
browser and says they are the devices seen in this window, and the agents' report keeps the worst 30 of them. Until
the review of Sat 12 Dec 2026 the list held the newest 200 alone, so past 200 devices the one with the most skips
could be missing from both. The lists, the export and the reports read only their own devices (the swipe report too,
since Sun 13 Dec 2026: the devices of the swipes it shows).

What a read costs (the store counts every row a question looks at, not the rows it answers with):

- **One bound on each side of `ts`** (`tightestRange` in `src/stats-episodes.js`). With the window's start and the
  bucket's start both in the `WHERE`, SQLite opened the index at the window's and read the whole week: 13,051 rows to
  find the 4 of a nine-minute stretch, and 5 with the one bound.
- **A count only when the page is full**, or past the end (`handleEpisodesList`), carried forward from the last one
  (`src/kept-count.js`). The latest 50 of the week cost 13,211 rows, and 122 now.
- **The notes reader** (`tools/notes-telemetry.mjs`) asks for a note's nine minutes and the 200 s after them, where an
  episode begun in them can end, since this list bounds an episode by its end. Quiet, that is one request, which
  touches only the rows it returns. Once its first page is full, that page's count takes in the 200 s too, so a busy
  stretch costs about a page more than it did without them: for 36 tabs at one episode in 12 s each, a few dozen
  visitors, 5 list requests and 7,706 rows returned and counted where 4 took 4,986, and then one small question for
  each of his devices, for the part of those 200 s it did not read. No later page reads in them, so the stretch keeps
  its four pages.
- **A build's episodes have an index of their own** (`idx_episodes_build_ts`, migration 007).
- **An agents' report reads 250,000 rows, the health page 23,000, the week's summary 200,000** each time one is made
  (the summary's parts: the details of the top views 81,000, the kinds of anomaly 38,000, the sessions, the timeline
  and the roll-up 26,000 each), as measured on Sat 12 Dec 2026; since then an agents' report counts the automated runs
  it leaves out in its pass over the sessions, one scan of the window fewer. So ask for a narrow stretch (`bucketFrom`
  and `bucketTo`, or `around` with `padSec`), or for a build.
- **The pass over the sessions holds a window function since During use** (upstream's ba9a8d1: each episode's last
  hand act on its device, app and session). D1 runs one statement at a time, so every ingest waits behind a summary
  being made. Measured on Sun 13 Dec 2026 in `node:sqlite` on the loaded Intel (this machine's times, not D1's: the
  ratios are what carry over), over a seeded week of 13,300 episodes, the week's size that day, and three and five
  times that: the pass takes 357, 1,071 and 1,969 ms where the audit's pass without the window function took 87, 233
  and 356 (four to five and a half times as long), and the whole of `/api/summary` 2.4, 7.0 and 11.7 s against 2.1,
  6.2 and 9.9 (13 to 19 % longer: the roll-up of the views, 1.8 to 9 s, is most of it). The merged pass costs what
  upstream's does on the dashboard (361, 1,061 and 1,682 ms). In the agents' report it also counts the driven runs,
  374, 1,079 and 1,748 ms against upstream's 277, 824 and 1,350, which counts none; leaving them out of the dashboard's
  During use too would cost that pass 80 to 200 ms more.

### The knobs

Worker variables (`vars` in `wrangler.jsonc`, or the Cloudflare dashboard):

- `CF_PLAN`: `paid` (the default) or `free`. It chooses the figures the meter, the dashboard's strip, the sample and
  every reader's hour of rows read speak of.
- `SAMPLE_OTHERS`: 0 to 1, the share of other people's sessions to send (1 unless set); his devices are always 1. 0
  pauses theirs (202, `Retry-After: 1800`, sample 0): a new page holds its sends 30 minutes and then sends one episode
  to ask again; a page built before stops reporting until it is loaded again.

### Reading `/api/usage`

`/api/usage` reads the meter's row for the day, and the month's rows (31 at most) once in ten minutes; `/api/health`
has the same object as `cfUsage`.

- `plan`: `paid` or `free`.
- `limits`, `today` and `pct`: the UTC day. On Paid, `limits` is the month's allowances over 30 days (833 million rows
  read, 1.67 million rows written, 333,333 requests, 1 million CPU ms a day), so `pct` is the day's share of the
  month's pace, not a wall; jerk-daily's 90 % rule reads it so. `today.dbSizeBytes` is the last size a write reported.
- `limitsMonthly` and `month`: the UTC calendar month so far (`rowsRead`, `rowsWritten`, `workerReqs`, `d1Queries`),
  `projected` at its pace (with at least a tenth of the month taken as gone), and `pct` of the allowances. Cloudflare's
  billing month starts on the account's renewal day, so the two differ by days. The Worker cannot read its own CPU
  time (`cpuMs: null`).
- `storage`: `dbSizeBytes`, `includedBytes` (5 GB), `maxBytes` (10 GB), `pctOfMax`, and `stage`: `ok`, `sampling`
  (60 %), `others-paused` (90 %), `full` (a write failed for size in the last ten minutes), or `unknown`.
- `shedding.counters`: what this isolate shed since it started. Answers: `origin` (403), `caps` and `devices` (413),
  `addressRate` (an address's 202), `rate` (a device's 202), `rateAbuse` (429), `storagePaused`, `manualPaused`,
  `d1Busy`, `d1Full`, `d1Other`, `ownerPassSpent`, and `sampledAnswers`, the answers with a sample below 1. Episodes:
  `thinned`, and `episodesCut`, past a request's 10. Swipes: `swipesCut`, past a request's 48. Another isolate keeps
  its own: a sign, not a total.
- `shedding.rules`: the figures in force: `caps`, `originRules` (with `privateIpv6Cidrs`), `rateLimits`,
  `sampleOthers`, `sampleRules`, `thinRules`, `retryAfterSec`, `othersPausedUntil`, `lastOthersSample`,
  `ownerPassThisHour` (what his ids have passed of a pause this hour) and `readBudget` (an address's budget, and
  `allHourRows`, every reader's hour).
- `shedding.readBudget`: the reads this isolate made afresh without the key (`started`), refused by an address's budget
  (`refusedAddress`) or by every reader's hour (`refusedAll`), the kept answers given instead (`keptAnswers`), the rows
  they read (`rowsSpent`), and `allThisHour`, every isolate's rows this hour as this one last read them.
- `freeLimits`: the Free plan's caps, for reference.

### The probe

`node scripts/load-probe.mjs` (about 30 s on the Intel; all in one process over `node:sqlite`, nothing sent anywhere;
`--collector DIR` runs another tree's collector, `--json` prints the numbers). Its tabs follow their answers as a new
page does, except the broken ones that ignore them. Rows written are estimated as D1 bills them
(`scripts/lib/sqlite-d1.mjs`), and CPU is the process's less the time SQLite took; in (f) a statement over the
episodes is taken to read 50,000 rows, so a summary reads 200,000, as the live store's week does. On Sat 12 Dec 2026,
against the commit before the audit (`9cdee77`, which answered every report 200 and shed nothing):

| | `9cdee77` | now |
|---|---|---|
| (a) the honest mix above: answers; rows written a request, an episode kept; storage an episode kept | 457 of 200; 14.35, 8.92; 7.1 KB | the same answers; 14.40, 8.95 (his posts write his address's row every five minutes); 8.1 KB |
| (a) CPU ms a request, the median and the 95th percentile | 0.81, 2.15 | 1.11, 3.19 (1.01, 2.92 before the third round of review; runs on the Intel differ by about 0.1 and 0.5; 1.23, 3.44 on Sun 13 Dec 2026 at a load of 10 to 12, where upstream's `579b9ad` ran 0.97, 3.06) |
| (b) a tab at 264 episodes an hour (the busiest hour on record), a hand on it, following its answers: kept in its first and second hour | 264, 264 | 264, 264 (the sample for a busy device, added earlier that day and gone now, kept 118 and 68) |
| (b) a tab ignoring its answers, a post a second for ten minutes: kept, rows written | 600, 5,400 | 239, 2,151 (360 answered 202, one 429) |
| (c) 64 KB of tiny episodes from one device (971 of them); from a device each (1,018) | 4,859; 7,128 rows written | the newest 10 stored, 54 rows (the audit's first caps answered 413); 413, nothing written |
| (c) an old page's queue of 18 episodes, sent whole after a slow request (Sun 13 Dec 2026) | all 18 stored | the newest 10 stored, 54 rows (the audit's first caps answered 413) |
| (c) 10 episodes of 24 swipes; an old page's batch of 5 of 24; one episode of 25 swipes (Sun 13 Dec 2026, beside upstream's `579b9ad`) | 774, 389 and 81 rows written (240, 120 and 24 swipes kept) | 198 and 173 rows, every episode stored with the worst 48 swipes (the audit's first caps answered both with a 413); 413, nothing written |
| (c) 10 episodes with `swipes: []` and 48 drag steps each; with no swipes and 24 steps each | 240 swipes made, 774 rows; the same | 48 swipes (the cap of a request), 198 rows; the same |
| (c) one episode of 64 KB of skip events | 200, 9 rows | 200, 9 rows |
| (d) 300 summaries a second apart with `_fresh=1&x=<n>`, no key: summaries made | 300 (60 million rows read at production's size) | 1 |
| (d) ten rounds of six at once, a new window each round | 60 | 4 |
| (d) the dashboard's `_live` every 30 s for ten minutes, a report between each | 20 | 10 |
| (d) 20 with the key and `_fresh=1` | 20 | 20 |
| (e) a flood under his id from another address, 300 a minute for 30 minutes, his tab posting every 15 s | flood all kept (9,000); his tab 120 of 120 | flood 2,399 kept, 6,601 answered 202, none 429, 30 s the longest wait once its id is read; his tab 120 of 120, never closed |
| (e) an address that names his id once, then 600 requests a minute of 10 episodes under new ids, the store at 95 % | 29,900 kept in 5 minutes | none (the same as an address that never named it) |
| (e) the same with the store at 1 % | 29,900 | 7,170 (the address's 120 requests a minute), named or not |
| (f) one address, a new question every 2 s for 200 s (`comboLimit`, `bucketTo`, `device`, `top`, `deviceMatch`) | 100 made, 20.2 million rows read | 11 made, 2.7 million rows; 87 answered 503 |
| (f) a new address and a new question every second for 400 s | 400 made, 74.2 million rows | 93 made, 21.0 million rows (the hour's cap, 20.8 million); 237 answered 503 |
| (g) a stranger's tab left open at 264 episodes an hour, its stamps saying no input for 10 minutes: kept in its first and second hour | 264, 264 | 112, 66 (350 thinned) |
| (g) the same tab on Play, no input for 10 minutes | 264, 264 | 264, 264 (112, 66 before the third round of review) |
| (g) a tab whose every episode is the one a switch to another tab or app hands over, 2 s after a stroke (`visible: false`) | 264, 264 | 264, 264 (112, 66 before the third round of review) |
| (g) an old page's `ambient` episodes, no stamp, at 264 an hour | 264, 264 | 112, 66 (350 thinned) |
| (g) his unlisted device (a Spacesheep space's new id) left open at his address | 264, 264 | 264, 264 |
| (g) the same in another isolate than his listed tab, over one store at 60 %: kept, and the sample told | 264, 264; none told | 264, 264; 1 |
| (g) the same while a stranger in a third isolate names his id once with a `ts` centuries ahead, and from elsewhere after each post of his | 264, 264; none told | 264, 264; 1 (in the third round of review its probe of this found the device told 0.1, and 153 of its 264 an hour thinned) |
| (g) a new id at an address where his id was named, beside one elsewhere: the sample told at 60 % of the store | none told; 10 of 10 kept at each | 1, beside 0.1; 10 of 10 kept at each |
| (g) the same at 95 % of the store | 10 of 10 kept at each | 202 and `Retry-After: 1800` at each, nothing kept; told 1, beside 0 |
| (g) the same two ignoring their answers, a post a second for ten minutes | 600 kept at each | the same at each: 239 kept, 360 answered 202, one 429, 300 s the longest wait |

## Keys

Deleting records and renaming a device take a key, sent as `X-Telemetry-Key: <key>` or `Authorization: Bearer <key>`;
without it the answer is 401 and nothing changes. The dashboard asks for it the first time it is needed and keeps it in
that browser. The Worker holds only its SHA-256, the secret `WRITE_KEY_SHA256`; with no such secret these calls are shut.
Reporting (`POST /api/ingest`) and reading take no key; a read made afresh with it is not counted against the read
budget ("Reads" above), and the dashboard sends the key it holds with every read. The dashboard's password is a
separate secret, `DASHBOARD_PASS_SHA256`.

`bash scripts/new-secret.sh write-key` and `bash scripts/new-secret.sh password` each make a new one, keep it in this
Mac's login Keychain (`orbiflow-telemetry-write-key`, `orbiflow-telemetry`), print it nowhere, and set the secret;
`--dry-run` tries every step that stays on the Mac.

## Local Testing

```bash
cd collector
npm test
```

`npm test` runs every suite: `test/dashboard.test.js` drives the dashboard in a headless Chrome (`SCREENSHOT_DIR` says
where its stills go), and `test/page-fields.test.js` imports the page's `src/`, so run it in a whole clone of the
repository. The 3,000-episode scale test in `test/worker.test.js` bounds each heavy read's JavaScript time as a
ratio to a reference timed beside it in the same thread (stored JSON parsed, objects built, a sort, an answer
serialised, by V8 alone), in the thread's CPU time where Node has it (23.9 and later): the median of nine calls, each
over the two references around it. The bounds, the summary 1.9 times the reference, the compact list 1.15, the swipes
1.6, the corpus 2.1 and the agents' report 4.8, stand halfway, as a ratio, between the most an honest run cost on the
mini, where `npm run gate` runs, at loads up to 335 on its 10 cores, and the least the same read cost there made twice;
the Intel's costs are lower, so it passes too, and of a doubled read it fails the compact list and the swipes only.
The measurements are in the test's comment. Until Sun 13 Dec 2026 the bounds were milliseconds measured on the loaded
Intel, which the faster mini passed with every read made twice; the bound before those, 10 ms, was the Free plan's CPU
limit, and Workers Paid allows 30 s. A pass over every row that a read does not need still fails it (one filter for
each row in the swipes read took 215 ms).

## Deployment (Coordinator)

1. Provision D1 (`wrangler d1 create fn-telemetry-db`) and set `database_id` in `wrangler.jsonc`.
2. Initialize schema (`npm run db:init`).
3. Deploy Worker + Assets (`npm run deploy`). Deploy only a tree that holds `origin/main`: the live Worker is
   whatever tree was deployed last, so a deploy from an older tree takes away what `main` had gained since (the
   links to Orbiflow, for one). `curl -s https://fn-telemetry.mathornament.workers.dev/agent.json | grep -c
   orbiflowGithubPages` says 1 while they are there.
