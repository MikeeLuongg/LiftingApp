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
  const step = async (label, fn) => { try { await fn(); console.log('ok  ', label); } catch (e) { console.log('FAIL', label, e.message.split('\n')[0]); console.log('BODY:', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 500)); throw e; } };

  await step('open app', async () => { await page.goto('http://localhost:8081/'); await page.getByText('Welcome to LiftLog').waitFor(); });
  await step('go to maxes', async () => {
    await page.goto('http://localhost:8081/maxes');
    await btn('Browse the exercise library').waitFor();
  });
  for (const [name, max] of [['Back Squat', '315'], ['Bench Press', '255'], ['Deadlift', '315']]) {
    await step(`add ${name} ${max} from the library`, async () => {
      await btn('Browse the exercise library').click();
      await page.getByLabel('Search exercises').fill(name);
      await btn(`Add ${name}`).click();
      await page.getByPlaceholder('e.g. 315').fill(max);
      await btn('Save').click();
      await page.getByText(`${max} lb`).first().waitFor();
    });
  }
  await step('typo guard: 3150 rejected', async () => {
    await btn('Add a custom lift').click();
    await page.getByPlaceholder('e.g. Back Squat').fill('Test Lift');
    await page.getByPlaceholder('e.g. 315').fill('3150');
    await btn('Chest').first().click();
    await btn('Save').click();           // dialog should say typo
    const n = await page.getByText('Your max', { exact: true }).count();
    const visible = await page.getByText('Your max', { exact: true }).filter({ visible: true }).count();
    console.log(`     editor headings in DOM: ${n}, visible: ${visible}`);
    if (visible !== 1) throw new Error('expected to still be on the editor');
    await page.goBack();
  });
  await page.screenshot({ path: `${out}/1-maxes.png` });

  await step('new program: goal', async () => {
    await page.goto('http://localhost:8081/program');
    await btn('New program').click();
    await page.getByText("What’s the goal?").waitFor();
    await page.getByText('Strength', { exact: true }).click();
    await btn('Next').click();
  });
  await step('setup: 2 days', async () => {
    await page.getByText('Training days per week').waitFor();
    await page.getByRole('button', { name: 'Decrease Training days per week' }).click();
    await btn('Next').click();
  });
  await step('focus: pick exercises myself', async () => {
    await page.getByText('Build it around…').waitFor();
    await btn('Choose exercises from the library').click();
  });
  await step('days: add lifts', async () => {
    await page.getByText('Plan your days').waitFor();
    const add = async (day, lift) => { await btn('+ Add exercise from library').nth(day).click(); await btn(`Add ${lift}`).click(); };
    await add(0, 'Back Squat'); await add(0, 'Bench Press');
    await add(1, 'Deadlift'); await add(1, 'Bench Press');
    await btn('Next').click();
  });
  await step('review', async () => { await page.getByText('Weekly sets per muscle').waitFor(); });
  await page.screenshot({ path: `${out}/2-review.png`, fullPage: true });
  await step('create', async () => { await btn('Create program').click(); await btn('Delete program').waitFor(); });
  await step('today shows plan', async () => {
    await page.goto('http://localhost:8081/');
    await page.getByText('Plan', { exact: true }).waitFor();
  });
  await page.screenshot({ path: `${out}/3-today.png` });
  await step('data persists after reload', async () => { await page.reload(); await page.getByText('Plan', { exact: true }).waitFor(); });

  // ---- Phase 3: log a workout ----
  await step('start workout', async () => { await btn('Start workout').click(); await page.getByText('0 of 8 sets done').waitFor(); });
  await step('squat set 1: 6 reps @ RIR 3 is easier than planned, so sets 2-4 go up', async () => {
    await page.getByLabel('Set 1 reps', { exact: true }).first().fill('6'); // typed, then Done straight away
    await page.getByRole('button', { name: 'Mark set 1 done' }).first().click();
    await page.getByText('Set 1 · 255 lb × 6 · RIR 3').waitFor();
    await page.getByText('Set 1 was about 3 reps easier than planned, so the next sets are 275 lb.', { exact: false }).waitFor();
  });
  await step('squat set 2: on target at the new weight, weight stays', async () => {
    await page.getByRole('button', { name: 'Mark set 2 done' }).first().click();
    await page.getByText('Set 2 · 275 lb × 3 · RIR 3').waitFor();
  });
  await page.screenshot({ path: `${out}/5-workout.png` });
  await step('rest timer running at ~3:00', async () => {
    const t = await page.getByText(/^[23]:\d\d$/).first().innerText();
    console.log('     rest shows', t);
    await page.getByRole('button', { name: 'Add 15 seconds' }).click();
    await page.getByText(/^3:1\d$/).first().waitFor(); // +15 from ~3:00
  });
  await step('workout survives closing the app', async () => {
    await page.reload();
    await page.getByText('2 of 8 sets done').waitFor();
    await page.getByRole('button', { name: 'Skip rest' }).click();
  });
  for (const i of [3, 4]) {
    await step(`squat set ${i}: planned reps, weight stays (no fatigue credit)`, async () => {
      await page.getByRole('button', { name: `Mark set ${i} done` }).first().click();
      await page.getByText(`Set ${i} · 275 lb × 3 · RIR 3`).waitFor();
    });
  }
  await step('bench: log 2 of 4 sets, then finish (2 skipped)', async () => {
    await page.getByRole('button', { name: 'Mark set 1 done' }).first().click();
    await page.getByRole('button', { name: 'Mark set 2 done' }).first().click();
    await btn('Finish workout').click(); // confirm dialog auto-accepted
    await page.getByText('Estimated max').waitFor();
  });
  console.log('SUMMARY TEXT:', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 900));
  await page.screenshot({ path: `${out}/4-summary.png` });
  await step('back to Today: next day is Day 2', async () => {
    await btn('Done').click();
    await page.getByText('Day 2', { exact: true }).waitFor();
  });

  // ---- Phase 4/5: history, progress, backup ----
  await step('history lists the workout', async () => {
    await page.goto('http://localhost:8081/history');
    await page.getByText('● 2 same', { exact: false }).waitFor();
    await page.getByText('Day 1', { exact: false }).first().click();
    await page.getByText('Same weight, more reps: next time 275 lb × 4', { exact: false }).waitFor();
  });
  await step('progress shows the chart and records', async () => {
    await page.goto('http://localhost:8081/progress');
    await page.getByLabel(/Estimated max for Back Squat/).waitFor();
    await page.getByText('Heaviest set: 275 lb × 3', { exact: false }).waitFor();
  });
  await step('backup rejects text that is not a backup', async () => {
    await page.goto('http://localhost:8081/backup');
    await page.getByPlaceholder('{"version":1,...').fill('hello');
    await btn('Restore from backup').click(); // dialog: Not a LiftLog backup
    await page.getByText('Share backup', { exact: true }).waitFor();
  });
  await page.goto('http://localhost:8081/');
  console.log('TODAY TEXT:', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 700));
  console.log('ERRORS:', errors.length ? errors.slice(0, 5).join('\n') : 'none');
  await browser.close();
})().catch(() => process.exit(1));
