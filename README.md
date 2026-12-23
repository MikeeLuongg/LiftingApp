# LiftingApp

A personal iPhone workout app (Expo / React Native, TypeScript) that builds a program from your maxes and adjusts the weights each week from what you log.

- **Goals, chosen per program:** Strength, Muscle growth, or Strength + size
- **Progression:** double progression with reps-in-reserve (RIR) targets, planned deloads, and fatigue detection
- **Adjusts as you lift:** after each set, the next sets' weight adjusts to how it went (allowing for normal fatigue), and next session blends the plan with today's sets
- **Exercise library and locations:** 82 exercises, filtered by each location's equipment. Weights fit its plates and dumbbells, and you get swap suggestions when you train somewhere else.
- **Auto-build:** pick your main lifts, up to 3 priority muscles and a session length. The app builds the split, gives priorities extra volume, keeps the rest at maintenance, and lets you edit everything.
- **One-off workouts:** train outside a program. Start blank or from a program day, add exercises and sets as you go. It's saved to History and doesn't change your programs.
- **Research picks:** the auto-build prefers exercises that studies found grow each muscle best, and the library marks them.
- **Bodyweight exercises and unknown maxes:** bodyweight exercises progress by reps, then added weight. If you don't know a max, the first workout calibrates it.
- **Rest timer, history and progress charts.** All data stays on your phone.

**To run it on your iPhone, follow [`docs/IPHONE_SETUP.md`](docs/IPHONE_SETUP.md).**

The training rules and the research behind them are in [`docs/PLAN.md`](docs/PLAN.md). An 8-week simulation with real maxes is in [`docs/simulation.md`](docs/simulation.md).

## Status
- [x] Phase 1: program engine and tests
- [x] Phase 2: storage, Maxes screen, Program wizard
- [x] Phase 3: Today screen, logging, rest timer
- [x] Phase 4: History and Progress charts
- [x] Phase 5: polish, backup, running on iPhone
- [x] Exercise library, locations with equipment and weight limits, swaps, bodyweight progression, calibration
- [x] Auto-build around main lifts and priority muscles, with a session time limit and finer muscle groups

## Commands
```bash
npm install
npm test          # engine unit tests
npm run simulate  # regenerate docs/simulation.md
npm run typecheck
npm run lint
npx expo start    # run on your iPhone with Expo Go
```

`e2e/` holds browser click-throughs. `flow.js` adds lifts, builds a program and logs a workout. `locations.js` covers locations, swaps, calibration, bodyweight lifts, the auto-build and one-off workouts. They need Playwright:
`npx expo export --platform web --output-dir /tmp/web && node e2e/serve.js /tmp/web & node e2e/flow.js /tmp && node e2e/locations.js /tmp`
