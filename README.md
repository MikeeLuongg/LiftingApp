# LiftingApp

A personal iPhone workout app (Expo / React Native, TypeScript) that builds a program from your maxes and adjusts the weights each week from what you log.

- **Goals, chosen per program:** Strength, Muscle growth, or Strength + size
- **Progression:** double progression with reps-in-reserve (RIR) targets, planned deloads, and fatigue detection
- **Rest timer, history and progress charts.** All data stays on your phone.

**To run it on your iPhone, follow [`docs/IPHONE_SETUP.md`](docs/IPHONE_SETUP.md).**

The training rules and the research behind them are in [`docs/PLAN.md`](docs/PLAN.md). An 8-week simulation with real maxes is in [`docs/simulation.md`](docs/simulation.md).

## Status
- [x] Phase 1: program engine and tests
- [x] Phase 2: storage, Maxes screen, Program wizard
- [x] Phase 3: Today screen, logging, rest timer
- [x] Phase 4: History and Progress charts
- [x] Phase 5: polish, backup, running on iPhone

## Commands
```bash
npm install
npm test          # engine unit tests
npm run simulate  # regenerate docs/simulation.md
npm run typecheck
npm run lint
npx expo start    # run on your iPhone with Expo Go
```

`e2e/` holds a browser click-through (add lifts, build a program, check Today). It needs Playwright:
`npx expo export --platform web --output-dir /tmp/web && node e2e/serve.js /tmp/web & node e2e/flow.js /tmp`
