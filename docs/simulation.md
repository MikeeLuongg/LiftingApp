# 8-week simulation

Your maxes: squat 315 lb, bench 255 lb, deadlift 315 lb. The simulated lifter gets 0.4% stronger per week. It logs the planned weight for every set, so the mid-workout adjustments are not shown here; this checks the between-session rules.
Each row is one main lift for that week: weight × target reps @ target RIR, then what the lifter did and what the app changed.

## Strength

| Wk | Lift | Group | Planned | Did (reps @ RIR) | Result |
|---|---|---|---|---|---|
| 1 (blk 1 wk 1) | squat | Working | 4×255×3 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 255 × 4 |
| 1 (blk 1 wk 1) | bench | Working | 4×205×3 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 205 × 4 |
| 1 (blk 1 wk 1) | deadlift | Working | 4×255×3 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 255 × 4 |
| 2 (blk 1 wk 2) | squat | Working | 4×255×4 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 255 × 4 |
| 2 (blk 1 wk 2) | bench | Working | 4×205×4 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 205 × 4 |
| 2 (blk 1 wk 2) | deadlift | Working | 4×255×4 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 255 × 4 |
| 3 (blk 1 wk 3) | squat | Working | 4×255×4 @2 | 5@2, 4@3, 4@2, 3@3 | hold → 255 × 4 |
| 3 (blk 1 wk 3) | bench | Working | 4×205×4 @2 | 5@3, 5@2, 4@3, 4@2 | hold → 205 × 5 |
| 3 (blk 1 wk 3) | deadlift | Working | 4×255×4 @2 | 5@2, 4@3, 4@2, 3@3 | hold → 255 × 4 |
| 4 (blk 1 wk 4) | squat | Working | 4×255×4 @2 | 5@3, 5@2, 4@3, 4@2 | hold → 260 × 5 |
| 4 (blk 1 wk 4) | bench | Working | 4×205×5 @2 | 5@3, 5@2, 4@3, 4@2 | hold → 210 × 5 |
| 4 (blk 1 wk 4) | deadlift | Working | 4×255×4 @2 | 5@3, 5@2, 4@3, 4@2 | hold → 260 × 5 |
| 5 (blk 1 wk 5) | squat | Working | 4×260×5 @1 | 5@2, 5@1, 4@2, 4@1 | hold → 260 × 5 |
| 5 (blk 1 wk 5) | bench | Working | 4×210×5 @1 | 6@1, 5@2, 5@1, 4@2 | increase → 215 × 3 |
| 5 (blk 1 wk 5) | deadlift | Working | 4×260×5 @1 | 5@2, 5@1, 4@2, 4@1 | hold → 260 × 5 |
| 6 (deload) | squat | Working (deload) | 2×260×3 @4 | 3@4, 3@4 | deload (no change) |
| 6 (deload) | bench | Working (deload) | 2×210×3 @4 | 3@4, 3@4 | deload (no change) |
| 6 (deload) | deadlift | Working (deload) | 2×260×3 @4 | 3@4, 3@4 | deload (no change) |
| 7 (blk 2 wk 1) | squat | Working | 4×260×5 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 260 × 4 |
| 7 (blk 2 wk 1) | bench | Working | 4×215×3 @3 | 3@3, 3@3, 3@2, 3@2 | hold → 215 × 4 |
| 7 (blk 2 wk 1) | deadlift | Working | 4×260×5 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 260 × 4 |
| 8 (blk 2 wk 2) | squat | Working | 4×260×4 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 260 × 4 |
| 8 (blk 2 wk 2) | bench | Working | 4×215×4 @3 | 3@4, 3@3, 3@3, 3@2 | hold → 215 × 4 |
| 8 (blk 2 wk 2) | deadlift | Working | 4×260×4 @3 | 4@3, 3@4, 3@3, 3@3 | hold → 260 × 4 |

After 8 weeks: squat estimated 320 (true 325), bench estimated 264 (true 263), deadlift estimated 320 (true 325).

## Muscle growth

| Wk | Lift | Group | Planned | Did (reps @ RIR) | Result |
|---|---|---|---|---|---|
| 1 (blk 1 wk 1) | squat | Working | 3×240×6 @2 | 7@2, 6@3, 6@2 | hold → 240 × 7 |
| 1 (blk 1 wk 1) | bench | Working | 3×195×6 @2 | 7@2, 6@3, 6@2 | hold → 195 × 7 |
| 1 (blk 1 wk 1) | deadlift | Working | 3×240×6 @2 | 7@2, 6@3, 6@2 | hold → 240 × 7 |
| 2 (blk 1 wk 2) | squat | Working | 3×240×7 @2 | 7@3, 7@2, 6@3 | hold → 240 × 7 |
| 2 (blk 1 wk 2) | bench | Working | 3×195×7 @2 | 7@2, 6@3, 6@2 | hold → 195 × 7 |
| 2 (blk 1 wk 2) | deadlift | Working | 3×240×7 @2 | 7@3, 7@2, 6@3 | hold → 240 × 7 |
| 3 (blk 1 wk 3) | squat | Working | 3×240×7 @2 | 7@3, 7@2, 6@3 | hold → 245 × 7 |
| 3 (blk 1 wk 3) | bench | Working | 3×195×7 @2 | 7@3, 7@2, 6@3 | hold → 200 × 7 |
| 3 (blk 1 wk 3) | deadlift | Working | 3×240×7 @2 | 7@3, 7@2, 6@3 | hold → 245 × 7 |
| 4 (blk 1 wk 4) | squat | Working | 3×245×7 @1 | 8@1, 7@2, 7@1 | hold → 245 × 8 |
| 4 (blk 1 wk 4) | bench | Working | 3×200×7 @1 | 7@2, 7@1, 6@2 | hold → 200 × 7 |
| 4 (blk 1 wk 4) | deadlift | Working | 3×245×7 @1 | 8@1, 7@2, 7@1 | hold → 245 × 8 |
| 5 (blk 1 wk 5) | squat | Working | 3×245×8 @1 | 8@1, 7@2, 7@1 | hold → 245 × 8 |
| 5 (blk 1 wk 5) | bench | Working | 3×200×7 @1 | 7@2, 7@1, 6@2 | hold → 200 × 7 |
| 5 (blk 1 wk 5) | deadlift | Working | 3×245×8 @1 | 8@1, 7@2, 7@1 | hold → 245 × 8 |
| 6 (deload) | squat | Working (deload) | 2×240×6 @4 | 6@4, 6@4 | deload (no change) |
| 6 (deload) | bench | Working (deload) | 2×195×6 @4 | 6@4, 6@4 | deload (no change) |
| 6 (deload) | deadlift | Working (deload) | 2×240×6 @4 | 6@4, 6@4 | deload (no change) |
| 7 (blk 2 wk 1) | squat | Working | 3×245×8 @2 | 7@3, 7@2, 6@3 | hold → 245 × 7 |
| 7 (blk 2 wk 1) | bench | Working | 3×200×7 @2 | 7@2, 6@3, 6@2 | hold → 200 × 7 |
| 7 (blk 2 wk 1) | deadlift | Working | 3×245×8 @2 | 7@3, 7@2, 6@3 | hold → 245 × 7 |
| 8 (blk 2 wk 2) | squat | Working | 3×245×7 @2 | 7@3, 7@2, 6@3 | hold → 245 × 7 |
| 8 (blk 2 wk 2) | bench | Working | 3×200×7 @2 | 7@2, 6@3, 6@2 | hold → 200 × 7 |
| 8 (blk 2 wk 2) | deadlift | Working | 3×245×7 @2 | 7@3, 7@2, 6@3 | hold → 245 × 7 |

After 8 weeks: squat estimated 325 (true 325), bench estimated 260 (true 263), deadlift estimated 325 (true 325).

## Strength + size

| Wk | Lift | Group | Planned | Did (reps @ RIR) | Result |
|---|---|---|---|---|---|
| 1 (blk 1 wk 1) | squat | Top set | 1×265×3 @2 | 3@3 | hold → 265 × 4 |
| 1 (blk 1 wk 1) | squat | Back-off | 3×235×6 @3 | 7@3, 6@4, 6@3 | hold → 235 × 7 |
| 1 (blk 1 wk 1) | bench | Top set | 1×215×3 @2 | 3@3 | hold → 215 × 4 |
| 1 (blk 1 wk 1) | bench | Back-off | 3×190×6 @3 | 7@3, 6@4, 6@3 | hold → 190 × 7 |
| 1 (blk 1 wk 1) | deadlift | Top set | 1×265×3 @2 | 3@3 | hold → 265 × 4 |
| 1 (blk 1 wk 1) | deadlift | Back-off | 3×235×6 @3 | 7@3, 6@4, 6@3 | hold → 235 × 7 |
| 2 (blk 1 wk 2) | squat | Top set | 1×265×4 @2 | 3@3 | hold → 265 × 4 |
| 2 (blk 1 wk 2) | squat | Back-off | 3×235×7 @3 | 7@3, 6@4, 6@3 | hold → 235 × 7 |
| 2 (blk 1 wk 2) | bench | Top set | 1×215×4 @2 | 3@3 | hold → 215 × 4 |
| 2 (blk 1 wk 2) | bench | Back-off | 3×190×7 @3 | 7@3, 6@4, 6@3 | hold → 190 × 7 |
| 2 (blk 1 wk 2) | deadlift | Top set | 1×265×4 @2 | 3@3 | hold → 265 × 4 |
| 2 (blk 1 wk 2) | deadlift | Back-off | 3×235×7 @3 | 7@3, 6@4, 6@3 | hold → 235 × 7 |
| 3 (blk 1 wk 3) | squat | Top set | 1×265×4 @2 | 3@3 | hold → 270 × 4 |
| 3 (blk 1 wk 3) | squat | Back-off | 3×235×7 @3 | 7@4, 7@3, 6@4 | hold → 240 × 7 |
| 3 (blk 1 wk 3) | bench | Top set | 1×215×4 @2 | 3@3 | hold → 215 × 4 |
| 3 (blk 1 wk 3) | bench | Back-off | 3×190×7 @3 | 7@4, 7@3, 6@4 | hold → 195 × 7 |
| 3 (blk 1 wk 3) | deadlift | Top set | 1×265×4 @2 | 3@3 | hold → 270 × 4 |
| 3 (blk 1 wk 3) | deadlift | Back-off | 3×235×7 @3 | 7@4, 7@3, 6@4 | hold → 240 × 7 |
| 4 (blk 1 wk 4) | squat | Top set | 1×270×4 @1 | 4@1 | hold → 270 × 5 |
| 4 (blk 1 wk 4) | squat | Back-off | 3×240×7 @2 | 7@3, 7@2, 6@3 | hold → 240 × 7 |
| 4 (blk 1 wk 4) | bench | Top set | 1×215×4 @1 | 5@1 | hold → 215 × 6 |
| 4 (blk 1 wk 4) | bench | Back-off | 3×195×7 @2 | 7@3, 7@2, 6@3 | hold → 195 × 7 |
| 4 (blk 1 wk 4) | deadlift | Top set | 1×270×4 @1 | 4@1 | hold → 270 × 5 |
| 4 (blk 1 wk 4) | deadlift | Back-off | 3×240×7 @2 | 7@3, 7@2, 6@3 | hold → 240 × 7 |
| 5 (blk 1 wk 5) | squat | Top set | 1×270×5 @1 | 4@2 | hold → 270 × 5 |
| 5 (blk 1 wk 5) | squat | Back-off | 3×240×7 @2 | 8@2, 7@3, 7@2 | hold → 240 × 8 |
| 5 (blk 1 wk 5) | bench | Top set | 1×215×6 @1 | 5@1 | hold → 210 × 6 |
| 5 (blk 1 wk 5) | bench | Back-off | 3×195×7 @2 | 7@3, 7@2, 6@3 | hold → 195 × 7 |
| 5 (blk 1 wk 5) | deadlift | Top set | 1×270×5 @1 | 4@2 | hold → 270 × 5 |
| 5 (blk 1 wk 5) | deadlift | Back-off | 3×240×7 @2 | 8@2, 7@3, 7@2 | hold → 240 × 8 |
| 6 (deload) | squat | Top set (deload) | 1×260×3 @4 | 3@4 | deload (no change) |
| 6 (deload) | squat | Back-off (deload) | 2×240×6 @4 | 6@4, 6@4 | deload (no change) |
| 6 (deload) | bench | Top set (deload) | 1×210×3 @4 | 3@4 | deload (no change) |
| 6 (deload) | bench | Back-off (deload) | 2×195×6 @4 | 6@4, 6@4 | deload (no change) |
| 6 (deload) | deadlift | Top set (deload) | 1×260×3 @4 | 3@4 | deload (no change) |
| 6 (deload) | deadlift | Back-off (deload) | 2×240×6 @4 | 6@4, 6@4 | deload (no change) |
| 7 (blk 2 wk 1) | squat | Top set | 1×270×5 @2 | 3@3 | hold → 270 × 4 |
| 7 (blk 2 wk 1) | squat | Back-off | 3×240×8 @3 | 7@3, 6@4, 6@3 | hold → 240 × 7 |
| 7 (blk 2 wk 1) | bench | Top set | 1×210×6 @2 | 5@2 | hold → 210 × 6 |
| 7 (blk 2 wk 1) | bench | Back-off | 3×195×7 @3 | 7@3, 6@4, 6@3 | hold → 195 × 7 |
| 7 (blk 2 wk 1) | deadlift | Top set | 1×270×5 @2 | 3@3 | hold → 270 × 4 |
| 7 (blk 2 wk 1) | deadlift | Back-off | 3×240×8 @3 | 7@3, 6@4, 6@3 | hold → 240 × 7 |
| 8 (blk 2 wk 2) | squat | Top set | 1×270×4 @2 | 3@3 | hold → 270 × 4 |
| 8 (blk 2 wk 2) | squat | Back-off | 3×240×7 @3 | 7@3, 6@4, 6@3 | hold → 240 × 7 |
| 8 (blk 2 wk 2) | bench | Top set | 1×210×6 @2 | 5@2 | hold → 210 × 6 |
| 8 (blk 2 wk 2) | bench | Back-off | 3×195×7 @3 | 7@3, 6@4, 6@3 | hold → 195 × 7 |
| 8 (blk 2 wk 2) | deadlift | Top set | 1×270×4 @2 | 3@3 | hold → 270 × 4 |
| 8 (blk 2 wk 2) | deadlift | Back-off | 3×240×7 @3 | 7@3, 6@4, 6@3 | hold → 240 × 7 |

After 8 weeks: squat estimated 324 (true 325), bench estimated 260 (true 263), deadlift estimated 324 (true 325).
