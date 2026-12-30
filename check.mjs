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
  CAP_BACKUP_DATABASE: 'cap_solutions_test_' + id,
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
  for (const term of ['123 456-7890', 'abc12', 'cap-000001']) {
    await fill('productSearch', term);
    await see('Demo Laptop');
    assert.equal(await page.locator('tbody tr').count(), 1);
  }
  await fill('deviceQuery', 'mou');
  await page.locator('#device-categories [role=option]').first().click();
  await see('No products match these filters.');
  await fill('deviceQuery', 'lap');
  await page.locator('[name=deviceQuery]').press('ArrowDown');
  await page.locator('[name=deviceQuery]').press('Enter');
  await see('Demo Laptop');
  await click('Clear filters');
  await see('New Mouse');
  console.log('Phone, serial, CAP and device filters passed');
  await click('Barcode Generator');
  await fill('manual', 'manual-42');
  await click('Generate');
  await page.locator('.labels .barcode svg').waitFor();
  await click('Barcode PDFs');
  await see('Saved PDFs (3)');
  const searchBarcode = page.locator('.barcode-filters input[type=search]');
  await searchBarcode.fill('manual-42');
  await see('Saved PDFs (1)');
  const [pdfFile] = await Promise.all([page.waitForEvent('download'), click('Download PDF')]);
  assert.equal(
    readFileSync(await pdfFile.path())
      .subarray(0, 5)
      .toString(),
    '%PDF-',
  );
  await click('Generate barcodes');
  await page.locator('.barcode-filters select').selectOption('Used');
  await see('Barcodes (0)');
  await searchBarcode.fill('New Mouse');
  await see('Barcodes (1)');
  await fill('count', '10');
  await click('Generate');
  await page.locator('.labels .barcode svg').nth(9).waitFor();
  const middle = await page.locator('.labels .barcode svg').nth(1).textContent();
  await click('Barcode PDFs');
  await see('Saved PDFs (4)');
  await click('Generate barcodes');
  await click('Generate');
  await see('Barcodes (14)');
  await click('Barcode PDFs');
  await see('Saved PDFs (5)');
  const batches = (await probe('load')).body.pdfs;
  assert.deepEqual(
    batches.slice(0, 2).map((pdf) => pdf.codes.length),
    [1, 10],
  );
  assert.notEqual(batches[0].id, batches[1].id);
  assert.match(batches[1].created, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  await searchBarcode.fill(middle);
  await see('Saved PDFs (1)');
  console.log('Custom barcode, filters, PDF download and batch search passed');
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
  const refused = await probe('downloadBackup', { date: backups.files[0].id, password: '' });
  assert.match(refused.body.error, /password/);
  await click('Download SQL');
  await fill('password', env.ADMIN_PASSWORD);
  const [file] = await Promise.all([page.waitForEvent('download'), click('Download')]);
  const dump = readFileSync(await file.path(), 'utf8');
  for (const table of ['users', 'labels', 'products', 'movements', 'barcode_pdfs']) {
    assert(dump.includes('CREATE TABLE `' + table + '`'));
    assert(dump.includes('INSERT INTO `' + table + '` ('));
  }
  assert(dump.includes('MANUAL-42') && dump.includes('New Mouse'));
  assert.match(dump, /0x25504446/i);
  assert(!dump.includes(env.ADMIN_PASSWORD));
  assert.match(dump, /Dump completed on/);
  const recycle = async (type, ids, mode, password) =>
    (await probe('recycle', { type, ids, mode, password })).body;
  await click('Products');
  await page.getByLabel('Select page').check();
  await click('Delete selected');
  await click('Confirm deletion');
  await see('No products match these filters.');
  const deleted = (await probe('load')).body;
  assert.equal(deleted.events.length, 0);
  assert.equal(deleted.trash.length, 2);
  assert.match((await recycle('label', ['CAP-000001'], 'trash')).error, /reserved/);
  assert.equal(deleted.trash[0].deleted_by, deleted.user.name);
  assert.equal(await page.getByText('Recycle Bin').count(), 0);
  const dialog = page.getByRole('dialog');
  await click('Restore');
  await dialog.getByLabel('Select page').check();
  await click('Restore selected');
  await click('Confirm restore');
  await see('No deleted records in this view.');
  await click('Close');
  const restored = (await probe('load')).body;
  assert.equal(restored.products.length, 2);
  const events = restored.events.filter((e) => e.cap === 'CAP-000001');
  assert.match((await recycle('movement', [events.at(-1).id], 'trash')).error, /opening/);
  for (const kind of ['Sell', 'Rental', 'Stock Transfer', 'Asset Disposal']) {
    const ids = [events.find((e) => e.kind === kind).id];
    const result = await recycle('movement', ids, 'trash');
    assert(!result.error, result.error);
    assert.equal(result.trash.length, 1);
    if (kind === 'Asset Disposal')
      assert.equal(result.products.find((p) => p.cap === 'CAP-000001').state, 'Stock on Hand');
    const undo = await recycle('movement', ids, 'restore');
    assert.deepEqual(undo.events, restored.events);
    assert.deepEqual(undo.products, restored.products);
  }
  for (const section of ['Sales', 'Rentals']) {
    await click(section);
    await page.getByLabel('Select page').check();
    await click('Delete selected');
    await click('Confirm deletion');
    await dialog.waitFor({ state: 'hidden' });
  }
  for (const section of ['Sales', 'Rentals']) {
    await click(section);
    await click('Restore');
    assert.equal(await dialog.locator('.select-record').count(), 1);
    await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
    await click('Confirm restore');
    await see('No deleted records in this view.');
    await click('Close');
  }
  await click('Stock Movements');
  await click('Restore');
  await see('No deleted records in this view.');
  await click('Close');
  const batch = batches[1];
  const pair = batch.codes.slice(0, 2);
  const partial = await recycle('label', pair, 'trash');
  assert.equal(partial.pdfs.find((b) => b.id === batch.id).codes.length, 8);
  assert.deepEqual((await recycle('label', pair, 'restore')).pdfs, restored.pdfs);
  assert.match((await recycle('label', [...pair, 'CAP-000001'], 'trash')).error, /reserved/);
  assert.equal((await probe('load')).body.trash.length, 0);
  await click('Barcode Generator');
  await click('Barcode PDFs');
  await page.getByLabel('Select unused labels in PDF ' + batch.id, { exact: true }).check();
  await click('Delete selected');
  await click('Confirm deletion');
  await see('Saved PDFs (4)');
  await click('Restore');
  await dialog.getByLabel('Select page').check();
  await click('Delete selected permanently');
  await fill('password', env.ADMIN_PASSWORD);
  await click('Confirm permanent deletion');
  await see('No deleted records in this view.');
  await click('Close');
  assert.equal((await probe('load')).body.labels.length, 4);
  const lastId = [events[0].id];
  await recycle('movement', lastId, 'trash');
  assert.equal((await recycle('movement', lastId, 'purge', env.ADMIN_PASSWORD)).trash.length, 0);
  await recycle('product', ['CAP-000001'], 'trash');
  const purged = await recycle('product', ['CAP-000001'], 'purge', env.ADMIN_PASSWORD);
  assert.equal(purged.products.length, 1);
  assert.equal(purged.events.length, 1);
  const cap = purged.products[0].cap;
  const details = {
    name: 'Client',
    email: 'test@example.org',
    phone: '1234567890',
    address: 'Office',
    company: 'Test',
  };
  const sold = (await probe('move', { cap, kind: 'Sell', details })).body;
  const saleIds = [sold.events[0].id];
  assert.equal((await recycle('movement', saleIds, 'trash')).products[0].state, 'Stock on Hand');
  const rented = (
    await probe('move', {
      cap,
      kind: 'Rental',
      details: { ...details, from: '2030-01-01', to: '2030-01-02' },
    })
  ).body;
  assert.equal(rented.products[0].state, 'Rented');
  assert.match((await recycle('movement', saleIds, 'restore')).error, /conflict/);
  assert.deepEqual((await probe('load')).body.events, rented.events);
  assert.match((await recycle('movement', saleIds, 'purge', 'incorrect')).error, /password/);
  assert.equal(
    (await recycle('movement', [rented.events[0].id], 'trash')).products[0].state,
    'Stock on Hand',
  );
  assert.equal((await recycle('movement', saleIds, 'restore')).products[0].state, 'Sold');
  console.log('Conflicting restore blocked and original sale restored after resolving the rental');
  console.log('Bulk deletion, restore, linked history, PDFs, rollback and permanent deletion passed');
  await click('Log out');
  assert(!(await probe('load')).body.user);
  await login('worker@example.org');
  assert.match(
    (await recycle('product', ['CAP-000001'], 'purge', env.ADMIN_PASSWORD)).error,
    /Super Admin/,
  );
  assert.equal(await page.getByText('Backups').count(), 0);
  for (const action of ['backups', 'backupNow', 'downloadBackup', 'syncBackups']) {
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
