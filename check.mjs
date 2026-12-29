import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
const id = Date.now();
const env = {
  ...process.env,
  CAP_DEMO: '0',
  DB_NAME: 'cap_solutions_test_' + id,
  CAP_DATA_DIR: join(tmpdir(), 'cap-check-' + id),
  ADMIN_EMAIL: 'tester@example.org',
  ADMIN_PASSWORD: randomUUID(),
};
execFileSync('php', ['backend/setup.php'], { env });
const api = spawn('php', ['-S', '127.0.0.1:8097', 'backend/api.php'], { env });
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', console.error);
  await page.route('**/api.php', async (route) =>
    route.fulfill({ response: await route.fetch({ url: 'http://127.0.0.1:8097/api.php' }) }),
  );
  await page.goto('http://127.0.0.1:5173');
  const probe = (action, fields = {}, header = true) =>
    page.evaluate(
      async ({ action, fields, header }) => {
        const res = await fetch('/api.php', {
          method: 'POST',
          headers: header ? { 'X-Cap': '1' } : {},
          body: JSON.stringify({ action, ...fields }),
        });
        return { status: res.status, cache: res.headers.get('cache-control'), body: await res.json() };
      },
      { action, fields, header },
    );
  const anonymous = await probe('backups');
  assert(!anonymous.body.files && !anonymous.body.user);
  assert.equal(anonymous.cache, 'no-store');
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const fill = (k, v) => page.locator('[name="' + k + '"]').fill(v);
  const login = async (email) => {
    await fill('login', email);
    await fill('password', env.ADMIN_PASSWORD);
    await click('Sign in');
    await page.getByText('Inventory Overview').waitFor();
  };
  const see = (t) => page.getByText(t, { exact: true }).filter({ visible: true }).first().waitFor();
  await login('CapSolution');
  assert.match((await probe('load', {}, false)).body.error, /Invalid request/);
  assert(!(await probe('load')).body.users.some((row) => 'password' in row));
  await click('Generate Barcode');
  await click('Generate');
  await page.locator('.labels button').click();
  await fill('serial', 'ABC12');
  await fill('name', 'Demo Laptop');
  await fill('price', '1000');
  await fill('RAM', '8GB');
  await click('Save Product');
  await see('Demo Laptop');
  await page.locator('tbody tr').first().click();
  await click('Rental');
  async function contact() {
    for (const [k, v] of Object.entries({
      name: 'Client',
      email: 'client@example.org',
      phone: '1234567890',
      address: 'Office',
      company: 'Demo',
    }))
      await fill(k, v);
  }
  await contact();
  await fill('to', '2031-01-02');
  await click('Confirm Rental');
  await see('Rented');
  await page.locator('tbody tr').first().click();
  await click('Edit Product');
  assert.equal(await page.locator('input[name=RAM]').inputValue(), '8GB');
  await fill('RAM', '16 GB');
  await fill('price', '1500');
  await click('Save Changes');
  await see('16 GB');
  await see('₹1,770.00');
  await click('Edit Rental');
  await fill('to', '2001-01-01');
  await click('Save Changes');
  await see('End date precedes start date');
  await fill('to', '2031-02-01');
  await fill('name', 'Updated Renter');
  await click('Save Changes');
  await see('Updated Renter');
  await see('2031-02-01');
  assert.equal(await page.locator('.history-item').count(), 2);
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.locator('.dialog').evaluate((el) => el.scrollWidth <= el.clientWidth));
  await click('Edit Product');
  await fill('name', 'Discarded');
  await click('Cancel');
  assert.equal(await page.getByText('Discarded').count(), 0);
  await page.setViewportSize({ width: 1280, height: 850 });
  await click('Rental Return');
  await fill('reference', 'Returned');
  await click('Confirm Rental Return');
  await see('Stock on Hand');
  await page.locator('tbody tr').first().click();
  await click('Sell');
  await contact();
  await click('Confirm Sell');
  await see('Sold');
  await page.locator('tbody tr').first().click();
  await click('Edit Sale');
  await fill('company', 'Updated Company');
  await click('Save Changes');
  await see('Updated Company');
  await see('Updated Renter');
  assert.equal(await page.locator('.history-item').count(), 4);
  await click('Close');
  console.log('Product, rental and sale edits passed');
  for (const [action, status] of [
    ['Sales Return', 'Stock on Hand'],
    ['Stock Transfer', 'Stock on Hand'],
    ['Asset Allocation', 'Allocated'],
    ['Stock In', 'Stock on Hand'],
    ['Repair / Service', 'Under Repair'],
    ['Stock In', 'Stock on Hand'],
    ['Stock Out', 'Dispatched'],
    ['Stock In', 'Stock on Hand'],
    ['Asset Disposal', 'Disposed'],
  ]) {
    await page.locator('tbody tr').first().click();
    await click(action);
    await fill('reference', 'Test Office');
    await click('Confirm ' + action);
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await see(status);
  }
  console.log('Stock transitions passed');
  console.log('Barcode, product, rental, return, sale passed');
  await click('Import / Export');
  async function download(name) {
    const [dl] = await Promise.all([
      Promise.race([
        page.waitForEvent('download', { timeout: 11000 }),
        page
          .getByRole('alert')
          .innerText({ timeout: 12000 })
          .then((t) => {
            throw Error(t);
          }),
      ]),
      click(name),
    ]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(await dl.path());
    return wb;
  }
  const exported = await download('Export products');
  assert.equal(exported.worksheets[0].getRow(2).getCell(2).text, 'ABC12');
  const template = await download('Download template');
  template.worksheets[0].addRow(['', 'EXCEL1', 'New Mouse', 'Mouse', 'Fresh', 'Office', 100, 18]);
  await page.locator('[type=file]').setInputFiles({
    name: 'import.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await template.xlsx.writeBuffer(),
  });
  await see('New Mouse');
  console.log('Excel passed');
  await click('Manage Users');
  await click('Create Admin');
  await fill('name', 'Test Worker');
  await fill('email', 'worker@example.org');
  await fill('password', env.ADMIN_PASSWORD);
  await page.locator('form button').click();
  await see('Test Worker');
  await click('Backups');
  await see('No backups saved yet.');
  await click('Back up now');
  await see('Download SQL');
  const backups = (await probe('backups')).body;
  assert.equal(backups.files.length, 1);
  assert.equal(backups.database, env.DB_NAME);
  const refused = await probe('downloadBackup', { date: backups.files[0].date, password: '' });
  assert.match(refused.body.error, /password/);
  await click('Download SQL');
  await fill('password', env.ADMIN_PASSWORD);
  const [file] = await Promise.all([page.waitForEvent('download'), click('Download')]);
  const dump = readFileSync(await file.path(), 'utf8');
  for (const table of ['users', 'labels', 'products', 'movements'])
    assert(dump.includes('CREATE TABLE `' + table + '`'));
  assert(!dump.includes(env.ADMIN_PASSWORD));
  assert.match(dump, /Dump completed on/);
  await click('Log out');
  assert(!(await probe('load')).body.user);
  await login('worker@example.org');
  assert.equal(await page.getByText('Backups').count(), 0);
  for (const action of ['backups', 'backupNow', 'downloadBackup']) {
    const denied = await probe(action);
    assert.equal(denied.status, 403);
    assert(!denied.body.files);
  }
  console.log('Session, backup creation, password confirmation, download and access checks passed');
  assert.equal(await page.getByText('Manage Users').count(), 0);
  const reply = await page.evaluate(
    async () =>
      await (
        await fetch('/api.php', {
          method: 'POST',
          headers: { 'X-Cap': '1' },
          body: JSON.stringify({ action: 'user' }),
        })
      ).json(),
  );
  assert.match(reply.error, /Super Admin/);
  for (const width of [390, 768, 1080, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  console.log('Roles, login, logout, responsive widths passed');
} finally {
  await browser?.close();
  api.kill();
}
