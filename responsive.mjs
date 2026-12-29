import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const sizes = [
  [280, 653],
  [320, 568],
  [344, 882],
  [360, 640],
  [360, 800],
  [375, 667],
  [375, 812],
  [384, 854],
  [390, 844],
  [393, 852],
  [400, 880],
  [412, 915],
  [414, 896],
  [428, 926],
  [430, 932],
  [440, 956],
  [480, 854],
  [540, 720],
  [568, 320],
  [667, 375],
  [812, 375],
  [844, 390],
  [915, 412],
  [600, 960],
  [700, 900],
  [701, 950],
  [724, 1024],
  [768, 1024],
  [800, 1280],
  [820, 1180],
  [834, 1194],
  [900, 1200],
  [901, 900],
  [1024, 724],
  [1024, 768],
  [1050, 800],
  [1051, 800],
  [1100, 760],
  [1101, 760],
  [1152, 864],
  [1220, 800],
  [1221, 800],
  [1240, 800],
  [1280, 720],
  [1280, 800],
  [1360, 768],
  [1366, 768],
  [1440, 900],
  [1536, 864],
  [1600, 900],
  [1920, 1080],
  [2560, 1440],
];
if (process.env.MOBILE_SWEEP === '1') {
  for (let width = 280; width <= 480; width++) {
    if (!sizes.some(([w]) => w === width)) sizes.push([width, 800]);
  }
}
const browser = await chromium.launch({ channel: 'chrome' });
const failures = new Map();
const capture = process.env.CAPTURE === '1';
if (capture) mkdirSync('test-results', { recursive: true });
const user = { id: 1, name: 'CapSolution', role: 'Super Admin' };
const categories = [
  'Laptop',
  'Monitor',
  'CPU',
  'SSD',
  'Mouse',
  'Pendrive',
  'Graphic Card',
  'Memory Card',
];
const names = [
  'Dell Latitude 5420',
  'Dell 24" Monitor',
  'HP EliteDesk 800',
  'Samsung 980 SSD',
  'Logitech M185',
  'SanDisk Ultra',
  'NVIDIA RTX 3060',
  'SanDisk Extreme',
];
const today = '2026-12-29';
const products = Array.from({ length: 30 }, (_, i) => ({
  cap: 'CAP-' + String(940 - i).padStart(6, '0'),
  serial: 'SN2234956' + i,
  category: categories[i % 8],
  name: names[i % 8],
  condition: i % 2 ? 'Fresh' : 'Refurbished',
  state: ['Stock on Hand', 'Rented', 'Sold'][i % 3],
  price: 42500,
  tax: 18,
  location: 'Main Store',
  config: i % 8 === 0 ? { RAM: '16 GB', Processor: 'Intel Core i5', SSD: '512 GB' } : {},
  received: today,
}));
const events = products.flatMap(({ cap, state }, i) =>
  [
    ...(i % 3
      ? [
          {
            kind: i % 3 === 1 ? 'Rental' : 'Sell',
            state,
            details: {
              from: today,
              to: '2026-12-30',
              name: 'Sample Client',
              email: 'client@example.com',
              company: 'Demo Systems',
              address: 'Demo Office, Bengaluru',
              phone: '0000000000',
            },
          },
        ]
      : []),
    { kind: 'Stock In', state: 'Stock on Hand', details: { location: 'Main Store' } },
  ].map((event, j) => ({ ...event, cap, admin: user.name, day: today, id: 100 - i * 2 - j })),
);
const data = {
  user,
  users: [user, { name: 'Test Worker', email: 'worker@example.com', role: 'Admin', id: 2 }],
  today,
  products,
  categories,
  events,
  labels: ['CAP-000955'],
  trash: [{type:'product',item:'CAP-000999',cap:'CAP-000999',title:'Demo laptop',info:'SERIAL123',deleted_at:'2026-12-29 13:12:01'}],
  pdfs: [{ id: 100, created: '2026-12-29 12:00:00', codes: ['CAP-000955'] }],
};
try {
  const page = await browser.newPage({ hasTouch: true });
  page.setDefaultTimeout(4500);
  page.on('pageerror', (error) => {
    throw error;
  });
  let signedIn = false;
  await page.route('**/api.php', (route) => {
    const { action } = route.request().postDataJSON();
    if (action === 'login') signedIn = true;
    if (action === 'backups' && signedIn) {
      return route.fulfill({
        json: {
          database: 'cap_solutions_demo',
          lastScheduled: '2026-12-29 02:05:00',
          files: [{ date: today, time: '02:05:00', bytes: 20480 }],
        },
      });
    }
    return route.fulfill({ json: signedIn ? data : { demo: true } });
  });
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:5173');
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const nav = async (name) => {
    if (!(await page.locator('aside').isVisible())) await click('Toggle navigation');
    await click(name);
  };
  let checks = 0;
  async function audit(view) {
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of sizes) {
      const size = width + 'x' + height;
      await page.setViewportSize({ width, height });
      const errors = await page.evaluate(() => {
        const failed = [];
        const rect = (el) => el.getBoundingClientRect();
        const menu = document.querySelector('#device-categories');
        if (menu) {
          const input = rect(document.querySelector('[name=deviceQuery]'));
          if (Math.abs(rect(menu).width - input.width) > 1 || Math.abs(rect(menu).left - input.left) > 1)
            failed.push('Device dropdown misaligned');
        }
        const visible = (el) => el.getClientRects().length > 0;
        const target = document.querySelector('.dialog') || document;
        const controls = target.querySelectorAll(
          'button,.metric,.legend,.dialog,.two,.rank,.between,.row,.movement-filters,.product-filters,.labels,.barcode,.login,section,article,header,aside,.content-scroll,.heading,.price-strip,.detail-fields,.history-fields,.pagination,.product-summary,.stock-actions,.form-actions,.search',
        );
        for (const el of [document.documentElement, ...controls]) {
          if (!visible(el)) continue;
          const label = el.className || el.tagName;
          if (el.scrollWidth > el.clientWidth + 1)
            failed.push(label + ' width +' + (el.scrollWidth - el.clientWidth));
          if (el.tagName === 'BUTTON' && el.scrollHeight > el.clientHeight + 1)
            failed.push(el.textContent + ' button height');
        }
        const modal = document.querySelector('.dialog');
        if (modal) {
          const r = rect(modal);
          if (r.top < 0 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1)
            failed.push('dialog bounds');
          for (const el of modal.querySelectorAll('input,select,button')) {
            if (rect(el).right > r.right + 1 || rect(el).left < r.left - 1)
              failed.push('dialog control');
          }
        }
        const scroller = document.querySelector('.content-scroll');
        if (scroller) {
          const header = rect(document.querySelector('header')),
            footer = rect(document.querySelector('footer'));
          if (
            header.top !== 0 ||
            Math.abs(footer.bottom - innerHeight) > 1 ||
            rect(scroller).bottom > footer.top + 1 ||
            header.bottom > rect(scroller).top + 1
          )
            failed.push('header/footer');
          if (!modal) {
            scroller.scrollTop = scroller.scrollHeight;
            if (Math.abs(scroller.scrollTop + scroller.clientHeight - scroller.scrollHeight) > 1)
              failed.push('vertical scroll');
            scroller.scrollTop = 0;
          }
        }
        for (const table of document.querySelectorAll('.scroll')) {
          if (table.scrollWidth > table.clientWidth) {
            if (innerWidth <= 900) failed.push('wide table');
            table.scrollLeft = table.scrollWidth;
            if (Math.abs(table.scrollLeft + table.clientWidth - table.scrollWidth) > 1)
              failed.push('table scroll');
            table.scrollLeft = 0;
          }
        }
        for (const metric of target.querySelectorAll('.metric')) {
          if (
            rect(metric.querySelector('strong')).left +
              metric.querySelector('strong').innerText.length * 16 >
            rect(metric.querySelector('.spark')).left
          )
            failed.push('metric overlap');
        }
        return [...new Set(failed)];
      });
      if (errors.length)
        failures.set(size, [...(failures.get(size) || []), view + ': ' + errors.join(', ')]);
      if (
        capture &&
        [280, 320, 390, 724, 1024, 1240, 1360, 1440].includes(width) &&
        ['dashboard', 'products', 'movements', 'barcode', 'login', 'rental-edit'].includes(view)
      )
        await page.screenshot({ path: 'test-results/' + view + size + '.png' });
    }
    checks++;
  }
  await page.locator('[name=login]').waitFor();
  await audit('login');
  await page.fill('[name=login]', 'demo');
  await page.fill('[name=password]', 'test');
  await click('Sign in');
  await page.locator('.metrics').waitFor();
  await audit('dashboard');
  await click('Notifications');
  await audit('alerts');
  await click('Close');
  await nav('Products');
  await audit('products');
  await page.locator('[name=deviceQuery]').click();
  await page.locator('#device-categories').waitFor();
  await audit('device-dropdown');
  await page.keyboard.press('Escape');
  await click('Add Product');
  await audit('add');
  await click('Close');
  await page.locator('tbody tr').first().click();
  await audit('details');
  await click('Edit Product');
  await audit('product-edit');
  await click('Close');
  await nav('Stock Movements');
  await audit('movements');
  await click('Record Movement');
  await audit('movement-form');
  await click('Close');
  for (const [screen, edit] of [
    ['Sales', 'Edit Sale'],
    ['Rentals', 'Edit Rental'],
  ]) {
    await nav(screen);
    await audit(screen);
    await page.locator('tbody tr').first().click();
    await click(edit);
    await audit(screen === 'Sales' ? 'sale-edit' : 'rental-edit');
    await click('Close');
  }
  await nav('Barcode Generator');
  await click('Show label');
  await audit('barcode');
  await click('Barcode PDFs');
  await audit('barcode-pdfs');
  await nav('Products');
  await click('Restore');
  await audit('deleted-products');
  await click('Delete permanently');
  await audit('purge');
  await click('Cancel');
  await click('Close');
  await nav('Import / Export');
  await audit('excel');
  await nav('Manage Users');
  await audit('users');
  await click('Create Admin');
  await audit('admin-form');
  await click('Close');
  await nav('Backups');
  await click('Download SQL');
  await audit('backup-download');
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    if (width <= 900) {
      await page.getByLabel('Toggle navigation').tap();
      await page.locator('aside').waitFor();
      await page.locator('aside nav button').first().tap();
      assert(!(await page.locator('aside').isVisible()));
    }
  }
  console.log(checks, 'screens;', sizes.length, 'sizes');
  for (const [size, errors] of failures) console.log(size, errors.join(' | '));
  console.log(
    'PASS',
    sizes
      .map((s) => s.join('x'))
      .filter((s) => !failures.has(s))
      .join(' '),
  );
  if (failures.size) process.exitCode = 1;
} finally {
  await browser.close();
}
