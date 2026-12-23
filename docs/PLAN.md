# LiftLog: training rules and the research behind them

This file records the rules the program engine (`src/engine/`) follows, and why.

## Goals (chosen per program)
| Goal | Main lifts | Accessories | Rest |
|---|---|---|---|
| Strength | 4 x 3-6, RIR 3 -> 1, main lifts suggested 2x/week | 3 x 8-12, RIR 2 -> 1 | 3:00 / 1:30 |
| Muscle growth | 3 x 6-12, RIR 2 -> 1 | 3 x 10-20, RIR 1 -> 0 | 2:00 / 1:30 |
| Strength + size | Top set 1 x 3-6 @ RIR 2 -> 1, then 3 x 6-10 @ RIR 3 -> 2 | 3 x 10-20, RIR 1 -> 0 | 3:00 / 1:30 |

The muscle-growth main lifts stop at RIR 1 rather than 0. That is a safety choice for barbell compounds.

## Rules
- **Starting weight:** 1RM / (1 + (reps + RIR) / 30), rounded to 5 lb, starting at the bottom of the rep range. Week 1 uses one extra rep in reserve in case your maxes are out of date.
- **Block structure:** 5 training weeks, with the target RIR stepping toward failure, then a deload week (half the sets, RIR 4). Weights carry over into the next block.
- **During a workout (autoregulation):** the first set of each exercise is pre-filled with a suggested weight. You can change it, then try to hit the target reps and RIR. After every set you log, the app estimates today's strength from that set and adjusts the sets still to come:
  - **Within about a rep of the target:** the weight stays. RIR estimates are usually off by about a rep (Halperin 2022).
  - **Easier than planned:** the next sets go up toward the weight that would hit the target reps and RIR.
  - **Harder than planned:** they go down the same way.
  - **Normal fatigue is expected:** at the same weight, later sets have about one rep less in the tank. With 2 minutes of rest, trained lifters kept their reps for two sets, then lost 8-29% over sets 3-5 (Ratamess 2007). A later set only lowers the weight if it's harder than that. Fatigue never counts the other way: tapping Done on a later set with the planned reps doesn't raise the weight.
  - **Limits:** one set moves the weight at most 10%, in the location's plate or dumbbell steps. With light weights, where one step is more than 10% (30 to 35 lb dumbbells), one step is taken only if it lands closer to the target than staying put.
  - **Weights you set yourself are never changed.** Deload weeks only ever get lighter, and bodyweight exercises aren't changed.
  - **Later groups follow too:** back-off sets get their weight from how the top set went.
  - Choosing loads from RPE/RIR has done as well as or slightly better than fixed percentages of a max (Helms 2018; Hickmott 2022).
- **After each session (double progression):**
  - If any set fell below the rep minimum, or sets were 2 or more reps harder than the RIR target, the weight drops about 5% (at least 5 lb) and reps reset.
  - If average reps reached within 1 of the top of the range and the sets weren't harder than the RIR target, the weight goes up 5 lb (upper body) or 10 lb (lower body), capped at 10% of the load, and reps reset.
  - Otherwise the weight stays the same and the target is +1 rep over your lowest set.
  - Weights may have changed during the workout, so these rules start from the weight you used for most sets.
  - **Blended with today:** your best set today predicts the weight for next session's rep target at next session's RIR. The weight moves halfway toward that prediction, in whole plate steps, and only when the gap is at least two steps:
    - An increase stays an increase, up to 10%.
    - A decrease stays a decrease, down to 10%.
    - A hold moves at most one step.

    The prediction uses the best set without the fatigue correction, so logging the same RIR on every set can't inflate it.
- **Estimated max:** load x (1 + (reps + RIR) / 30), with reps + RIR capped at 15. Each session moves the estimate at most 5%, then smooths it 50%. It only goes down after a session that went worse than planned. A set that went as planned only shows you're at least that strong.
- **Fatigue:** two sessions in a row where at least half the set groups dropped trigger a suggested deload. You can accept or dismiss it.
- **Volume check:** direct sets count 1 and indirect sets count 0.5. For the growth goals, the app flags any muscle outside 10-20 sets a week.

## Exercise library and locations
- **Library:** 82 exercises. Each one lists the muscles it trains (direct and helper), the equipment it needs, how it's loaded (barbell, plate machine, dumbbell per hand, cable stack, kettlebell, bodyweight) and its movement pattern (squat, hinge, horizontal push, vertical pull, and so on).
- **Locations:** each has a name, an equipment checklist and weight limits: the smallest barbell jump, the heaviest dumbbell, the gap between dumbbells, and the gap between plates on cable and machine stacks.
- **Building a program:** the library shows only what the program's location has, and weights round to that location's steps. Weight increases are at least one step (a dumbbell jump of 5 lb, for example).
- **Training somewhere else:** pick the location on Today.
  - Exercises it can't do get swap suggestions: library exercises with the same movement pattern that it can do, with your own lifts and the most shared main muscles first. You can swap, skip it for the day, or do it anyway.
  - A swap is logged in history but doesn't change the original exercise's plan.
  - If the heaviest weight is too light (dumbbells that stop at 50 lb, say), you use the heaviest weight with more reps, worked out from your estimated max at the same RIR. Your regular weight is kept for next time, because a lighter weight isn't a sign you got weaker.
- **When a weight can't go up:** if you reach the top of the range at the location's heaviest weight, or on a bodyweight exercise with no way to add weight, the rep target keeps climbing (up to 5 past the top of the range) instead of the weight. Sets far from failure still build muscle when you take them close to failure (Schoenfeld 2017, load).
- **Unknown max:** leave it blank and the first workout calibrates it. You pick a weight for the target reps at the target RIR, that set gives the estimated max, and every other set group of that lift gets a weight from it.
- **Bodyweight exercises:** the weight is added weight (0 = bodyweight only). They progress by reps first. At the top of the range with reps to spare, the app adds the smallest step (for example 5 lb on a dip belt or a held dumbbell), then progresses that the normal way. They have no estimated max, because the app doesn't know your bodyweight.

## Building around main lifts and priority muscles
- **Muscle groups:** 13 groups: chest, lats, upper back, front, side and rear delts, biceps, triceps, quads, hamstrings, glutes, calves and abs. Saves from before the split are migrated: library lifts take their new tags from the library, and custom lifts map "back" to lats + upper back and "shoulders" to front + side delts.
- **Split by days per week:** 1-3 days full body; 4 upper/lower; 5 upper/lower/push/pull/legs; 6 push/pull/legs twice.
- **Main lifts:** you choose them. They're trained first in their sessions with the goal's main-lift sets. Strength gains are biggest for exercises done early in a session, while order doesn't change muscle growth (Nunes 2021). Strength and Strength + size train them twice a week when two days fit; Muscle growth trains them once.
- **Weekly set targets** (direct sets count 1, helper sets 0.5):

  | Goal | Priority | No priorities set | Not a priority |
  |---|---|---|---|
  | Muscle growth, Strength + size | 18 | 12 | 4 (maintenance) |
  | Strength | 12 | 6 | 3 (maintenance) |

  Maintenance is low on purpose. Size and strength were kept for months on one-third or one-ninth of the training volume in young adults (Bickel 2011), and on as little as one session a week and one set per exercise as long as the weights stayed heavy (Spiering 2021). That leaves recovery for the priorities.
- **Up to 3 priority muscles**, so each gets enough sets and recovery.
- **Per session:** at most 11 sets for one muscle. Gains per session flatten out around there (Remmert 2025, preprint). Priority muscles are spread over more days, and can go on any day (lateral raises after legs, for example).
- **Picking accessories:** library exercises for the muscle furthest below target, priorities first, using only what the location has. It prefers your own lifts, exercises that also help other muscles still below target, and variety in exercises and movement patterns across the week.
- **Session length:** each session must fit your limit. The estimate is about 4 s per rep, the goal's rest after every set, 6 min of warm-ups per main lift and 1.5 min of setup per accessory. If something doesn't fit, the app says which muscles came up short.
- **Research picks:** when several exercises fit, the builder prefers ones that studies found grow a muscle better, and the library marks them ★. The ranking uses training studies that measured growth, not EMG "activation": in Plotkin 2023, hip thrusts showed more glute EMG than squats, yet both grew the glutes about the same.
  - Overhead triceps extensions over pushdowns (Maeo 2023).
  - Seated leg curls over lying ones (Maeo 2021).
  - Straight-knee calf raises over seated ones (Kinoshita 2023).
  - Smaller preference for exercises that load a muscle while it's stretched: incline curls, cable lateral raises, Romanian deadlifts, pullovers. Training at long muscle lengths tends to build as much or more muscle (Pedrosa 2022; Wolf 2023 review).
- **The result is a draft:** you can change every day before creating the program. The Review screen checks priorities against their targets.

## One-off workouts
- **Starting one:** from Today, start blank or copy a program day with its current weights. Add exercises from the library and add sets as you go.
- **Weights:** each new exercise gets a suggested first set from your current estimated max for the reps and RIR you choose. Default is 3 × 8 at RIR 2, resting 2 min, or 3 min for 6 reps or fewer. With no max, you pick the weight. The next sets then adjust exactly as in program workouts.
- **What it changes:** it's saved in History and counts toward records and weekly sets. A max you haven't set gets filled in from your best set. Programs aren't touched: their weights, schedule and estimated-max chart stay as they were.

## Sources
- Plotkin et al. 2022, load vs. rep progression: https://pubmed.ncbi.nlm.nih.gov/36199287/
- Robinson et al. 2024, proximity to failure: https://sportrxiv.org/index.php/server/preprint/download/295/699/654
- Zourdos et al. 2016, RIR-based RPE scale: https://pubmed.ncbi.nlm.nih.gov/30747900/
- Halperin et al. 2022, RIR prediction accuracy: https://pubmed.ncbi.nlm.nih.gov/34542869/
- Schoenfeld et al. 2017, low vs. high load: https://pubmed.ncbi.nlm.nih.gov/28834797/
- Schoenfeld, Ogborn & Krieger 2017, weekly volume: https://pubmed.ncbi.nlm.nih.gov/28755103/
- Pelland et al. 2024 (preprint), volume and frequency: https://sportrxiv.org/index.php/server/preprint/view/460
- Schoenfeld et al. 2016, rest intervals: https://pubmed.ncbi.nlm.nih.gov/26605807/
- Singer et al. 2024, rest intervals: https://pubmed.ncbi.nlm.nih.gov/39205815/
- Hickmott et al. 2022, autoregulation: https://pubmed.ncbi.nlm.nih.gov/35038063/
- Helms et al. 2018, RPE vs. percentage loading: https://pubmed.ncbi.nlm.nih.gov/29628895/
- Ratamess et al. 2007, rest intervals and reps across sets: https://pubmed.ncbi.nlm.nih.gov/17237951/
- Maeo et al. 2023, overhead vs. neutral-arm triceps extension: https://pubmed.ncbi.nlm.nih.gov/35819335/
- Maeo et al. 2021, seated vs. prone leg curl (Med Sci Sports Exerc 53(4))
- Kinoshita et al. 2023, standing vs. seated calf raise: https://pmc.ncbi.nlm.nih.gov/articles/PMC10753835/
- Plotkin et al. 2023, hip thrust vs. squat: https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2023.1279170/full
- Pedrosa et al. 2022, leg extension at long muscle lengths: https://katalog.lib.cas.cz/KNAV/EdsRecord/cmedm,33977835
- Wolf et al. 2023, range of motion and hypertrophy review: https://pubmed.ncbi.nlm.nih.gov/36662126/
- Bell et al. 2023, deloading consensus: https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/
- Bickel, Cross & Bamman 2011, maintenance dose: https://pubmed.ncbi.nlm.nih.gov/21131862/
- Spiering et al. 2021, minimal dose to maintain performance: https://pubmed.ncbi.nlm.nih.gov/33629972
- Nunes et al. 2021, exercise order: https://pubmed.ncbi.nlm.nih.gov/32077380/
- Remmert et al. 2025 (preprint), per-session volume: https://sportrxiv.org/index.php/server/preprint/view/537

The app is a training tool, not medical advice.
