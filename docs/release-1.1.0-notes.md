# Quizzical Club 1.1.0: store submission notes

Prepared November 29, 2026 on branch `weekly-board`. Plan and decisions: docs/leaderboard-plan.md.

## What's new (store "What's New" text)

- Weekly Board: the same 25 clues for every player, a new board every Sunday. You get 10 minutes
  and one ranked try a week.
- iPhone and iPad: see how you rank on Game Center.
- Practise the week's board as often as you like after your ranked try.

On Google Play, drop the Game Center line: the Weekly Board is played unranked on Android.

## App Review notes (App Store Connect → App Review Information → Notes)

> Quizzical Club 1.1.0 adds the Weekly Board: one solo board of 25 clues that is the same for every
> player during a week (Sunday 07:00 UTC to Sunday 07:00 UTC), with a 10-minute clock. The first
> try each week is ranked on a Game Center recurring leaderboard, "Weekly Board"
> (quizzical.weekly.board). Later tries are practice and are never posted.
>
> To see it: Today tab → "Weekly Board" card → "Play your ranked try". After the board, "See
> rankings" opens Game Center. Game Center sign-in is optional. Play never depends on it, and the
> sign-in sheet is only shown when the player taps "See rankings".
>
> We run no leaderboard server and receive no scores or names. Scores go only to Game Center, so our
> App Privacy answer stays "Data Not Collected". Nothing else in the app changed.

## Before submitting

- [ ] Game Center enabled on version 1.1.0 in App Store Connect, with the "Weekly Board" leaderboard
      added to the version (first submission with Game Center).
- [ ] TestFlight check on an iPhone: Game Center banner at launch; a ranked try; the score posted.
      The board's first period starts Sunday, December 6, 2026, 07:00 UTC, so posting can only be
      checked from then on. Before that, the app keeps the score and says "Sign in to Game Center…"
      or shows no rank.
- [ ] Android: the Weekly Board plays unranked; the result says rankings are on iPhone and iPad.
- [ ] Privacy policy and support pages published with the Weekly Board sections.

## Google Play

- No Play Games Services in 1.1.0 (Families policy, docs/leaderboard-plan.md §7). Data safety is
  unchanged.
- versionCode 21.
