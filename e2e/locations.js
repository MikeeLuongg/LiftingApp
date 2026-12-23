// Click-through for the exercise library, locations, swaps, calibration and bodyweight lifts.
// Usage: node e2e/serve.js (in another shell), then node e2e/locations.js <screenshot dir>
const { chromium, devices } = require('playwright');
const out = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('dialog', async (d) => { console.log('DIALOG:', d.message().replace(/\n+/g, ' | ')); await d.accept(); });
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const text = (t) => page.getByText(t, { exact: false }).first().waitFor();
  const step = async (label, fn) => { try { await fn(); console.log('ok  ', label); } catch (e) { console.log('FAIL', label, e.message.split('\n')[0]); console.log('BODY:', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 800)); throw e; } };
  const fromLibrary = async (name) => {
    await page.getByLabel('Search exercises').fill(name);
    await btn(`Add ${name}`).click();
  };

  await step('gym location: full gym preset', async () => {
    await page.goto('http://localhost:8081/program');
    await btn('Add a location').click();
    await page.getByPlaceholder('e.g. Gym, Home, Hotel').fill('Gym');
    await btn('Full gym').click();
    await text('23 selected');
    await btn('Save').click();
    await text('23 kinds of equipment');
  });
  await step('home location: dumbbells up to 50 lb', async () => {
    await btn('Add a location').click();
    await btn('Dumbbells only').click();
    await btn('Pull-up bar').click();
    for (let i = 0; i < 10; i++) await btn('Decrease Heaviest dumbbell (lb)').click();
    await page.screenshot({ path: `${out}/l1-location.png`, fullPage: true });
    await btn('Save').click();
    await text('dumbbells up to 50 lb');
  });
  await step('maxes from the library', async () => {
    await page.goto('http://localhost:8081/maxes');
    await btn('Browse the exercise library').click();
    await page.screenshot({ path: `${out}/l2-library.png` });
    await fromLibrary('Back Squat');
    await page.getByPlaceholder('e.g. 315').fill('315');
    await btn('Save').click();
    await text('315 lb');
    await btn('Browse the exercise library').click();
    await fromLibrary('Incline Dumbbell Press');
    await text('Your max per dumbbell');
    await page.getByPlaceholder('e.g. 315').fill('100');
    await btn('Save').click();
    await text('100 lb');
  });
  await step('program at the gym with library exercises', async () => {
    await page.goto('http://localhost:8081/program');
    await btn('New program').click();
    await page.getByText('Muscle growth', { exact: true }).click();
    await btn('Next').click();
    await btn('Decrease Training days per week').click();
    await btn('Decrease Training days per week').click();
    await text('Where will you train?');
    await btn('Gym').click();
    await btn('Next').click();
    await btn('Choose exercises from the library').click();
    for (const name of ['Back Squat', 'Incline Dumbbell Press', 'Romanian Deadlift', 'Pull-Up']) {
      await btn('+ Add exercise from library').click();
      await fromLibrary(name);
    }
    await text('Max not set: you’ll pick the weight in your first workout');
    await text('Bodyweight: reps first, then added weight');
    await btn('Next').click();
    await text('No max yet for Romanian Deadlift');
    await page.screenshot({ path: `${out}/l3-review.png`, fullPage: true });
    await btn('Create program').click();
    await btn('Delete program').waitFor();
  });
  await step('today at home suggests swaps and lighter dumbbells', async () => {
    await page.goto('http://localhost:8081/');
    await text('Where are you training?');
    await btn('Home').click();
    await text('Swap Back Squat?');
    await text('Swap Romanian Deadlift?');
    await btn('Goblet Squat').waitFor();
    await text('Heaviest here is 50 lb dumbbells at Home');
    await text('(instead of Back Squat)');
    await page.screenshot({ path: `${out}/l4-today-home.png`, fullPage: true });
  });
  await step('workout: calibrate, capped dumbbells, bodyweight', async () => {
    await btn('Start workout').click();
    await text('0 of 12 sets done');
    await text('Instead of Back Squat today');
    await text('Pick a weight you can lift');
    await page.getByRole('button', { name: /^Mark set \d+ done$/ }).first().click(); // no weight yet: refused
    await text('0 of 12 sets done');
    const weights = page.getByLabel('Set 1 weight', { exact: true });
    await weights.nth(0).fill('60'); await weights.nth(0).blur();
    await weights.nth(2).fill('70'); await weights.nth(2).blur();
    await page.screenshot({ path: `${out}/l5-workout.png`, fullPage: true });
    for (let i = 0; i < 12; i++) await page.getByRole('button', { name: /^Mark set \d+ done$/ }).first().click();
    await text('12 of 12 sets done');
    await text('Set 1 · 60 lb each × ');
    await text('Set 1 · bodyweight × 10');
    await btn('Finish workout').click();
    await text('Swapped in today');
    await text('The weight was limited by the equipment here');
    await text('next time bodyweight × 11');
    await page.screenshot({ path: `${out}/l6-summary.png`, fullPage: true });
  });
  await step('swapped exercises got a max; program exercises kept theirs', async () => {
    await page.goto('http://localhost:8081/maxes');
    await text('Goblet Squat');
    const body = await page.locator('body').innerText();
    console.log('     MAXES:', body.replace(/\n+/g, ' | ').slice(0, 400));
    if (!/Goblet Squat[^|]*\|[^|]*\|\s*\d+ lb/.test(body.replace(/\n+/g, ' | '))) throw new Error('Goblet Squat has no max');
    await page.goto('http://localhost:8081/');
    await text('Plan');
    if (await page.getByText('Swap Back Squat?').count()) throw new Error('the gym has a squat rack: no swap expected');
    await text('Back Squat');
  });
  await step('auto-build around main lifts and priority muscles', async () => {
    await page.goto('http://localhost:8081/program');
    await btn('New program').click();
    await page.getByText('Strength + size', { exact: true }).click();
    await btn('Next').click();
    await btn('Increase Session length').click(); // 90 min
    await text('90 min');
    await btn('Next').click();
    await text('full body split for 3 days a week with what Gym has');
    await btn('+ Back Squat').click();
    await btn('+ Bench Press').click();
    await btn('Side delts').click();
    await btn('Upper back').click();
    await text('Everything else drops to about 4 sets a week');
    await btn('Build my program').click();
    await text('Plan your days');
    const names = await page.locator('input').evaluateAll((els) => els.map((e) => e.value));
    if (!names.includes('Full body C')) throw new Error(`day names: ${names.join(', ')}`);
    await text('About ');
    await page.screenshot({ path: `${out}/l7-built-days.png`, fullPage: true });
    await btn('Next').click();
    await text('Side delts · priority');
    await page.screenshot({ path: `${out}/l8-built-review.png`, fullPage: true });
    await btn('Create program').click();
    await text('Priorities: Side delts, Upper back');
  });
  await step('auto-built lifts were saved', async () => {
    await page.goto('http://localhost:8081/maxes');
    await text('Bench Press');
    await text('Lateral Raise');
  });
  await step('one-off workout: blank, add from library, calibrate, add a set', async () => {
    await page.goto('http://localhost:8081/');
    await btn('Start a one-off workout instead').click();
    await page.getByPlaceholder('One-off workout').fill('Arm day');
    await btn('Start workout').click();
    await text('Add your first exercise');
    await btn('+ Add exercise from library').click();
    await page.getByLabel('Search exercises').fill('Hammer Curl');
    await btn('Add Hammer Curl').click();
    await text('Add Hammer Curl');
    await btn('Add exercise').click();
    await text('Pick a weight you can lift for 8 reps');
    await page.getByLabel('Set 1 weight', { exact: true }).first().fill('30');
    await page.getByLabel('Set 1 reps', { exact: true }).first().fill('12');
    await page.getByRole('button', { name: 'Mark set 1 done' }).first().click();
    await text('Set 1 was about 4 reps easier than planned');
    await btn('+ Add set').click();
    await text('0 of 4 sets done'.replace('0', '1'));
    await page.screenshot({ path: `${out}/l9-oneoff.png`, fullPage: true });
    await btn('Finish workout').click();
    await text('One-off workouts are saved in your history');
    await page.goto('http://localhost:8081/history');
    await text('Arm day');
    await text('One-off workout · 1 sets');
    await page.goto('http://localhost:8081/maxes');
    await text('Hammer Curl');
  });
  console.log('ERRORS:', errors.length ? errors.slice(0, 5).join('\n') : 'none');
  await browser.close();
})().catch(() => process.exit(1));
