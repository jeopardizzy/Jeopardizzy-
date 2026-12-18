# Leaderboard plan: the Weekly Board

Status: plan only, nothing built. Written November 28, 2026.
Model: Gladius's weekly gauntlet (Gladius DECISIONS.md, 2026-11-22 and 2026-11-24): platform
leaderboards instead of our own server, one challenge a week that is the same for everyone, and a
score that sorts by what matters first and breaks ties with a number a player understands.

## 1. What is ranked

**The Weekly Board.** A solo 5×5 board, the same for every player all week:

- 5 tasks picked by the week's seed from the Board Builder pool (`builderCategories()`: 136
  merged tasks, each with 5 difficulty levels), one clue per level, so every column runs 100 → 500.
  Tasks that can't be read without a picture or a voice prompt stay out.
- The player answers every clue in order, typed or spoken ("Say it"), with the same checker as the
  Workbook (`isCorrect`). One try per clue, with no hints and no passing back.
- A 10-minute clock for the whole board.
- **Free for everyone**, Full Club or not. It's a reason to open the app every week and shows the
  paid content. (Gladius made the same call.)

Team games stay unranked: one phone, a host who judges, and teams of any size can't be compared
fairly.

## 2. Score

`score = points + speed bonus`

- **Points:** the values of the clues answered correctly, from 0 to 7,500 and always a multiple of
  100.
- **Speed bonus:** the seconds left on the clock, divided by 6 and rounded down, so 0–99. It never
  outweighs a single correct clue.
- So **6,437** reads as "6,400 points, speed bonus 37". Higher points always rank first, and time
  only breaks ties. This is the same idea as Gladius's "7 wins and 42%".
- Store-side score limits: 0–7,599 on both boards, so an impossible score is rejected.

## 3. Attempts: one ranked try per week

With the same clues for a week, repeat attempts turn into memorisation (Gladius avoided this with
fresh dice each attempt; quiz answers can't be re-rolled).

- **The first complete attempt of the week is the one that's posted.** After that, the board can
  still be played as practice, which is clearly labelled and never posted.
- Leaving mid-board counts as finished: what's answered is scored and posted, so quitting can't
  buy a second try.
- This is enforced on the device (stored per week). Reinstalling would allow another try, which is
  accepted for v1, the same trade-off Gladius made with device-reported scores.

## 4. Where the scores live: Game Center and Google Play Games

Same reasons as Gladius: no server, no running cost, no accounts of our own, and Apple and Google
handle player names, privacy and abuse.

- **iPhone and iPad:** a Game Center **recurring** leaderboard, `quizzical.weekly.board`
  (integer, best score, high to low), starting Sunday 07:00 UTC with a 7-day duration and restart.
- **Android:** a Play Games leaderboard, "Weekly Board" (integer, higher is better, limits
  0–7,599). Play shows daily, weekly and all-time views, and its weekly view resets Sunday 07:00 UTC.
- **The week turns Sunday 07:00 UTC** in the app as well (`weekSeed()` next to `dailySeed()` in
  `lib/random.ts`). Play's weekly reset is fixed at midnight UTC−7 year-round, so this keeps all
  three in step.
- iOS and Android are **two separate boards**, which is the cost of not running a server.
  BACKLOG: one cross-platform board through the Cloudflare Worker we already run for multi-phone
  games, if players ask for it.
- **The website:** the Weekly Board can be played there, but it isn't ranked. A line under the
  result says rankings live in the iPhone and Android apps.

### Posting rules (taken from the Gladius review fixes)

- Post when the ranked attempt ends. A score earned while signed out is kept and posted at the
  next sign-in.
- Game Center: post only into the board period that matches the attempt's week, so a device clock
  set a week off can't put this week's board on another week's leaderboard. The week number goes
  into the score's `context` for auditing.
- Play Games exposes no period, so Android relies on the device-clock check only.
- An attempt that started last week isn't posted.

## 5. Integration

**Our own small Capacitor plugin**, `app/plugins/leaderboard`, with an iOS (GameKit) side and an
Android (Play Games v2) side, about 150 lines each. Gladius chose its own bridges for the same
reasons: support for recurring boards and the period check, and no extra dependency manager.
Community plugins such as `@openforge/capacitor-game-connect` were looked at; check whether they
support Capacitor 8 and the iOS 14 GameKit calls before deciding, and use one only if it covers
both.

```ts
interface LeaderboardPlugin {
  signIn(): Promise<{ signedIn: boolean }>;
  submit(o: { score: number; week: number }): Promise<{ posted: boolean }>;
  show(): Promise<void>;                     // the platform's own board UI
  myRank(): Promise<{ rank: number | null; score: number | null }>;
}
```

- A web stub, like `purchases.ts`'s web adapter, so tests and the website work without stores.
- Android stays completely off until the Play Games ids are filled in `res/values` (Gladius
  pattern), so a build made before the Play Console setup never touches Play Games.
- Sign-in is quiet at launch (Game Center's own banner, Play Games' auto sign-in). The app never
  blocks play on it.

## 6. Screens

- **Home:** a "🏆 Weekly Board" card under the Daily Board. It shows the time left this week, then
  either "Play your ranked try" or "Your score: 6,437 · rank 12".
- **Weekly Board screen:** the Workbook layout (one clue, an answer field, "Say it"), plus the
  clock and a 100–500 strip showing progress.
- **Result:** the score with its breakdown (points + speed bonus), the player's rank when the
  platform returns it, "See rankings" (opens the Game Center or Play Games board), and a practice
  replay.
- Everything uses the existing typography and colors, and respects reduce-motion.

## 7. Privacy, policy and age rating

- **Apple:** data that Game Center collects is Apple's to declare, so the App Privacy answer stays
  "Data Not Collected".
- **Google:** the Data safety form must list what the Play Games SDK collects (player identity,
  game scores, app activity, diagnostics). That ends "No data collected" on Play.
- **Google Play Families policy (checked November 29, 2026):** the app's Play target audience is
  9–12, 13–15, 16–17 and 18+, a mixed audience with children, so the Families policy applies. It
  says mixed-audience apps "must not implement APIs or SDKs that are not approved for use in
  child-directed services unless they are used behind a neutral age screen or implemented in a way
  that does not result in the collection of data from children". Neither that policy nor the Play
  Games Services terms (developer.android.com/games/pgs/terms, which say nothing about children)
  approve Play Games for child-directed services. **Decision: v1 ranks on iOS only.** Android plays
  the Weekly Board unranked, with no Play Games SDK and an unchanged Data safety form. BACKLOG:
  Android rankings behind a neutral age screen (birth year; Play Games sign-in offered only to
  players 13 and over), or a cross-platform board on our own Worker that stores no personal data.
- **Privacy policy page** (`public/privacy.html`): add a "Leaderboards" section saying scores and
  your Game Center or Play Games nickname go to Apple or Google when you choose to sign in, and
  nothing goes to us.
- **All-ages content** (no alcohol, drug or tobacco clues) also applies to the Weekly Board pool;
  it draws from the same reviewed content.

## 8. Store setup (outside the code)

- **App Store Connect** (Safari on M1-1): enable Game Center, create the recurring leaderboard
  (its id can't be deleted once live), add the Game Center capability, and submit the leaderboard
  with the app version.
- **Play Console:**
  1. Play Games Services, Configuration: create the project.
  2. Add two Android OAuth clients, one with the app-signing SHA-1 and one with the upload-key SHA-1.
  3. Create the "Weekly Board" leaderboard (its sort order is fixed once published).
  4. Publish the configuration at least 2 hours before the app release, and update Data safety.

## 9. Tests

- **Unit:**
  - the week seed and boundary (Sunday 07:00 UTC, including the minute before and after)
  - the same board for every device in a week, and a different board the next week
  - the score formula and its limits
  - one ranked try: practice isn't posted, and quitting mid-board posts
  - the period check, and "started last week isn't posted"
  - signed-out scores are posted at the next sign-in
- **End-to-end:**
  - the web build with a leaderboard stand-in, like `trial.spec.ts`
  - Home card states, a full ranked run, the result, practice mode
  - the clock running out
- **On devices:** sign-in, posting and the platform board on an iPhone, an iPad and an Android
  phone, before release.

## 10. Order of work

1. Weekly board generator and scoring, with unit tests (shared logic, nothing platform-specific).
2. The Weekly Board screen, Home card and result, on the web stub, with end-to-end tests.
3. The Families policy check for Play Games, which decides step 5.
4. The iOS GameKit plugin, the App Store Connect leaderboard, and a TestFlight check.
5. The Android Play Games plugin and the Play Console setup, or ranking on iOS only if step 3 says
   no.
6. The privacy page and Data safety, the store "What's New", and a release as 1.1.0.

## Decisions for you (recommendation first)

1. ~~Ranked attempts~~ **Decided November 28, 2026: one ranked try per week** (section 3). Later
   plays are practice and are never posted.
2. ~~Clock~~ **Decided November 28, 2026: 10 minutes** for the 25 clues. The speed bonus is the
   seconds left divided by 6 (0–99).
3. ~~Scope~~ **Decided November 28, 2026: v1 ranks only the Weekly Board.** BACKLOG: a daily
   recurring board for the Daily Board, and an all-time board ("Total correct answers").
