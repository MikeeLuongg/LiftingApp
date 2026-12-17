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
  await step('go to maxes', async () => { await btn('Enter my maxes').click(); await page.getByText('Quick add').waitFor(); });
  for (const [name, max] of [['Back Squat', '315'], ['Bench Press', '255'], ['Deadlift', '315']]) {
    await step(`add ${name} ${max}`, async () => {
      await btn(`+ ${name}`).click();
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
    await page.getByText("What's the goal?").waitFor();
    await page.getByText('Strength', { exact: true }).click();
    await btn('Next').click();
  });
  await step('setup: 2 days', async () => {
    await page.getByText('Training days per week').waitFor();
    await page.getByRole('button', { name: 'Decrease Training days per week' }).click();
    await btn('Next').click();
  });
  await step('days: add lifts', async () => {
    await page.getByText('Plan your days').waitFor();
    const add = async (lift) => { await btn('+ Add exercise').first().click(); await btn(lift).click(); };
    await add('Back Squat'); await add('Bench Press');
    await btn('+ Add exercise').nth(1).click(); await btn('Deadlift').click();
    await btn('+ Add exercise').nth(1).click(); await btn('Bench Press').click();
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
  console.log('TODAY TEXT:', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 700));
  console.log('ERRORS:', errors.length ? errors.slice(0, 5).join('\n') : 'none');
  await browser.close();
})().catch(() => process.exit(1));
