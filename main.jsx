import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard,
  Barcode,
  Package,
  ArrowLeftRight,
  ShoppingCart,
  CalendarClock,
  Users,
  LogOut,
  PanelLeft,
  Search,
  Bell,
  ChevronDown,
  Plus,
  X,
  Laptop,
  Monitor,
  Cpu,
  HardDrive,
  Mouse,
  Usb,
  MemoryStick,
  Gpu,
  Printer,
  Download,
  Wrench,
  PackageMinus,
  Undo2,
  Trash2,
  History,
  FileSpreadsheet,
  Layers,
  ArrowRight,
  ChevronRight,
  Check,
} from 'lucide-react';
import JsBarcode from 'jsbarcode';
import sidebarLogo from './cap-solutions.svg';
import Dashboard from './Dashboard';
import { flow, inventoryAlerts, latestByCap } from './inventory';
import Notifications from './Notifications';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import './style.css';

const nav = [
  ['Dashboard', LayoutDashboard],
  ['Barcode Generator', Barcode],
  ['Products', Package],
  ['Stock Movements', ArrowLeftRight],
  ['Sales', ShoppingCart],
  ['Rentals', CalendarClock],
  ['Import / Export', FileSpreadsheet],
  ['Manage Users', Users],
];
const actions = {
  'Stock on Hand': [
    'Sell',
    'Rental',
    'Stock Transfer',
    'Stock Out',
    'Asset Allocation',
    'Repair / Service',
    'Purchase Return',
    'Asset Disposal',
  ],
  Sold: ['Sales Return'],
  Rented: ['Rental Return'],
  Allocated: ['Stock In'],
  Dispatched: ['Stock In'],
  'Under Repair': ['Stock In'],
};
const specs = {
  Laptop: ['Processor', 'RAM', 'SSD', 'Graphics', 'Graphics model', 'Screen size', 'OS'],
  CPU: ['Processor', 'RAM', 'SSD', 'Graphics', 'Graphics model', 'OS'],
  Monitor: ['Screen size', 'Resolution', 'Refresh rate', 'Ports'],
  SSD: ['Capacity', 'Interface', 'Form factor'],
  Mouse: ['Connectivity', 'DPI'],
  Pendrive: ['Capacity', 'Interface'],
  'Graphic Card': ['Chipset', 'VRAM', 'Ports'],
  'Memory Card': ['Capacity', 'Speed class'],
};
const money = (v) =>
  '₹' + Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const taxed = (p) => money(p.price * (1 + p.tax / 100));
const matches = (obj, q) => JSON.stringify(obj).toLowerCase().includes(q.trim().toLowerCase());
function Brand() {
  return (
    <div className="brand">
      <span>
        <Layers size={28} strokeWidth={2.5} />
      </span>
      CAP <em>Solutions</em>
    </div>
  );
}
function Field({ label, name, options, optional = false, ...props }) {
  return (
    <label>
      {label}
      {optional ? ' (optional)' : ''}
      {options ? (
        <select name={name} required={!optional} {...props}>
          {options.map((o) => (
            <option key={o} value={o}>
              {o || 'Select…'}
            </option>
          ))}
        </select>
      ) : (
        <input name={name} required={!optional} {...props} />
      )}
    </label>
  );
}
function Label({ code }) {
  return (
    <div className="barcode">
      <svg
        ref={(el) => {
          if (el) JsBarcode(el, code, { format: 'CODE128', height: 55, fontSize: 16, margin: 8 });
        }}
      />
    </div>
  );
}
function Badge({ value }) {
  return (
    <span
      className={
        'badge ' +
        (value === 'Stock on Hand'
          ? 'green'
          : value === 'Fresh'
            ? 'blue'
            : value === 'Refurbished'
              ? 'purple'
              : value === 'Sold'
                ? 'orange'
                : '')
      }
    >
      {value}
    </span>
  );
}
const movementIcons = {
  Sell: ShoppingCart,
  Rental: CalendarClock,
  'Stock Transfer': ArrowLeftRight,
  'Stock Out': PackageMinus,
  'Asset Allocation': Users,
  'Repair / Service': Wrench,
  'Purchase Return': Undo2,
  'Asset Disposal': Trash2,
};

function DetailFields({ values, className = '' }) {
  return (
    <dl className={'detail-fields ' + className}>
      {Object.entries(values).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DeveloperCredit() {
  return (
    <footer className="developer-credit">
      Developed by{' '}
      <span>
        {' '}
        <a
          href="https://www.manithas.com"
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: 'none' }}
        >
          Manithas Technology PVT Ltd.
        </a>
      </span>
    </footer>
  );
}

const PAGE_SIZE = 20;

function Pagination({ total, current, onChange }) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  const start = Math.max(1, Math.min(current - 2, pages - 4));
  return (
    <div className="pagination" role="navigation" aria-label="Pagination">
      <span aria-live="polite">
        {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, total)} of {total}
      </span>
      <div>
        <button
          disabled={current === 1}
          onClick={() => onChange(current - 1)}
          aria-label="Previous page"
        >
          <ChevronRight style={{ transform: 'rotate(180deg)' }} />
        </button>
        {Array.from({ length: Math.min(pages, 5) }, (_, i) => start + i).map((n) => (
          <button key={n} aria-current={current === n ? 'page' : undefined} onClick={() => onChange(n)}>
            {n}
          </button>
        ))}
        <button
          disabled={current === pages}
          onClick={() => onChange(current + 1)}
          aria-label="Next page"
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}

async function requestInventory(action, fields = {}, signal) {
  const res = await fetch('/api.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Cap': '1' },
    body: JSON.stringify({ ...fields, action }),
    signal,
  });
  const result = await res.json();
  if (result.error) throw Error(result.error);
  return result;
}

function App() {
  const [data, set] = useState(null),
    [page, pageTo] = useState('Dashboard'),
    [modal, show] = useState(''),
    [q, setQuery] = useState(''),
    [filter, setFilter] = useState(''),
    [fullHistory, setFullHistory] = useState(false),
    [productFilters, setProductFilters] = useState({}),
    [listPage, setListPage] = useState(1),
    [menu, toggle] = useState(false),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [msg, toast] = useState(''),
    [code, choose] = useState(''),
    [kind, move] = useState(''),
    [category, cat] = useState('Laptop'),
    [price, cost] = useState(''),
    [tax, rate] = useState('18'),
    [batch, print] = useState([]),
    [graphics, gpu] = useState('Without graphic card');
  const input = useRef(),
    content = useRef(),
    timer = useRef();
  function open(m = '', cap = '') {
    fail('');
    choose(cap);
    show(m);
    if (m === 'Add Product') {
      cost('');
      rate('18');
      cat('Laptop');
      gpu('Without graphic card');
    }
  }
  function search(value) {
    setQuery(value);
    setListPage(1);
  }
  function changeProductFilter(e) {
    const { name, value } = e.target;
    setProductFilters((previous) => ({ ...previous, [name]: value }));
    setListPage(1);
  }
  function go(p, f = '') {
    open();
    pageTo(p);
    setFilter(p === 'Stock Movements' ? f : '');
    setFullHistory(p === 'Stock Movements' && Boolean(f));
    setProductFilters(p === 'Products' ? { status: f } : {});
    search('');
    if (innerWidth <= 900) toggle(false);
    content.current?.scrollTo(0, 0);
  }
  function notify(t) {
    toast(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => toast(''), 3200);
  }
  async function api(action, fields = {}, success) {
    wait(true);
    fail('');
    try {
      const d = await requestInventory(action, fields);
      set(d);
      if (action === 'logout') {
        go('Dashboard');
        print([]);
      }
      if (success && d.user) success(d);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    api('load');
    const key = (e) => {
      if (e.key === 'Escape') {
        open();
        toggle(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (!data?.user || busy || (modal && modal !== 'Notifications')) return;
    const controller = new AbortController();
    let refreshing = false;
    async function refresh() {
      if (document.hidden || refreshing) return;
      refreshing = true;
      try {
        const result = await requestInventory('load', {}, controller.signal);
        if (!controller.signal.aborted) set(result);
      } catch (error) {
        if (!controller.signal.aborted) console.warn('Inventory refresh failed', error);
      } finally {
        refreshing = false;
      }
    }
    if (modal === 'Notifications') refresh();
    const interval = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(interval);
      controller.abort();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [data?.user?.id, busy, modal]);
  const submit = (fn) => (e) => {
    e.preventDefault();
    if (!busy) fn(Object.fromEntries(new FormData(e.currentTarget)));
  };
  const alert = error && <p role="alert">{error}</p>;
  if (!data)
    return (
      <center>
        {alert || 'Loading inventory…'}
        {error && <button onClick={() => api('load')}>Retry</button>}
      </center>
    );
  const { user, products, events, categories, labels, users, today } = data;
  if (!user)
    return (
      <main className="login">
        <section>
          <Brand />
          <h2>Sign in</h2>
          <form onSubmit={submit((v) => api('login', v))}>
            <Field name="login" label="Username or email" autoComplete="username" />
            <Field name="password" label="Password" type="password" autoComplete="current-password" />
            {alert}
            <button disabled={busy}>Sign in</button>
          </form>
        </section>
        <DeveloperCredit />
      </main>
    );
  const index = Object.fromEntries(products.map((p) => [p.cap, p])),
    p = index[code],
    unused = labels.filter((l) => !index[l]);
  const device = (p, subtitle) => {
    const Icon =
      [Laptop, Monitor, Cpu, HardDrive, Mouse, Usb, Gpu, MemoryStick][categories.indexOf(p.category)] ||
      Package;
    return (
      <span className="device">
        <span>
          <Icon size={20} />
        </span>
        {subtitle ? (
          <div>
            {p.name}
            <small>{subtitle}</small>
          </div>
        ) : (
          p.name
        )}
      </span>
    );
  };
  const productRow = (p, short = false) => (
    <tr key={p.cap} onClick={() => open('Product Details', p.cap)}>
      <td>{device(p)}</td>
      <td>{p.cap}</td>
      {!short && (
        <>
          <td>{p.serial}</td>
          <td>{p.category}</td>
        </>
      )}
      <td>
        <Badge value={p.condition} />
      </td>
      <td>
        <Badge value={p.state} />
      </td>
      {!short && (
        <>
          <td>{taxed(p)}</td>
          <td>
            <ChevronRight size={16} />
          </td>
        </>
      )}
    </tr>
  );
  const productsPage = page === 'Products',
    stock = page === 'Stock Movements',
    sales = page === 'Sales',
    rental = page === 'Rentals',
    bar = page === 'Barcode Generator',
    home = page === 'Dashboard';
  const filters = [...new Set(['Stock In', 'Stock Out', ...events.map((e) => e.kind)])];
  const statuses = new Set(['Stock on Hand', 'Sold', 'Rented', ...products.map((p) => p.state)]);
  const { condition = '', status = '', deviceQuery = '' } = productFilters;
  const deviceTerm = deviceQuery.trim().toLowerCase();
  const filtered = products.filter(
    (p) =>
      (!condition || p.condition === condition) &&
      (!status || p.state === status) &&
      p.category.toLowerCase().includes(deviceTerm) &&
      matches(p, q),
  );
  const history = events.filter(
    (e) =>
      (stock
        ? !filter ||
          (filter === 'Stock In'
            ? flow(e) > 0
            : filter === 'Stock Out'
              ? flow(e) < 0
              : e.kind === filter)
        : sales
          ? e.kind === 'Sell'
          : e.kind === 'Rental') && matches([e, index[e.cap].name, index[e.cap].serial], q),
  );
  const byProduct = stock && !fullHistory;
  const latest = stock ? latestByCap(history) : null;
  const records = bar
    ? unused
    : page === 'Manage Users'
      ? users
      : productsPage
        ? filtered
        : byProduct
          ? [...latest.values()]
          : history;
  const unit = productsPage || byProduct ? 'product' : stock ? 'movement' : sales ? 'sale' : 'rental';
  const current = Math.min(listPage, Math.max(1, Math.ceil(records.length / PAGE_SIZE)));
  const visibleRows = records.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const pagination = (
    <Pagination
      total={records.length}
      current={current}
      onChange={(n) => {
        setListPage(n);
        document.getElementById('list-start')?.scrollIntoView({ block: 'start' });
      }}
    />
  );
  const alerts = inventoryAlerts(data);
  const start = (k, c = '') => {
    move(k);
    open('Record Movement', c);
  };
  const completed = (t) => () => {
    open();
    notify(t);
  };
  const items = Object.keys(actions).flatMap((s) => actions[s]);
  const moveItems = products.filter((p) => actions[p.state]?.includes(kind));
  const primary =
    home || productsPage ? (
      <button onClick={() => open('Add Product')}>
        <Plus />
        Add Product
      </button>
    ) : stock || sales || rental ? (
      <button onClick={() => start(sales ? 'Sell' : rental ? 'Rental' : 'Stock Transfer')}>
        <Plus />
        {sales ? 'New Sale' : rental ? 'New Rental' : 'Record Movement'}
      </button>
    ) : page === 'Manage Users' ? (
      <button onClick={() => open('Create Admin')}>
        <Plus />
        Create Admin
      </button>
    ) : null;
  function excel(mode, file) {
    fail('');
    import('./excel')
      .then((m) =>
        m.workbook(mode, file, products, specs, (rows) =>
          api('add', { rows }, () => {
            go('Products');
            notify(rows.length + ' products imported');
          }),
        ),
      )
      .catch((e) => fail(e.message));
  }
  return (
    <div className={menu ? 'shell toggled' : 'shell'}>
      {menu && <div className="scrim" onClick={() => toggle(false)} />}
      <aside>
        <img className="sidebar-logo" src={sidebarLogo} alt="CAP Solutions — Grow Together" />
        <nav>
          {nav.map(([n, Icon], i) =>
            i === 7 && user.role !== 'Super Admin' ? null : (
              <React.Fragment key={n}>
                {[0, 4, 6].includes(i) && (
                  <small>{i === 0 ? 'Main Menu' : i === 4 ? 'Transactions' : 'Management'}</small>
                )}
                <button onClick={() => go(n)} className={page === n ? 'active' : ''}>
                  <Icon />
                  {n}
                </button>
              </React.Fragment>
            ),
          )}
        </nav>
        <button className="logout" onClick={() => api('logout')}>
          <LogOut />
          Log out
        </button>
      </aside>
      <main>
        <header>
          <button aria-label="Toggle navigation" className="plain" onClick={() => toggle(!menu)}>
            <PanelLeft />
          </button>
          <h3>{page}</h3>
          <div className="search">
            <Search size={18} />
            <input
              ref={input}
              placeholder="Search products..."
              value={q}
              onChange={(e) => {
                if (!productsPage && !stock && !sales && !rental) go('Products');
                search(e.target.value);
              }}
            />
            {q ? (
              <button className="plain" onClick={() => search('')}>
                <X />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
          </div>
          <button
            aria-label="Notifications"
            title={alerts.count + ' active alerts'}
            className="plain bell"
            onClick={() => open('Notifications')}
          >
            <Bell />
            {alerts.count > 0 && <span>{alerts.count}</span>}
          </button>
          <button className="profile" onClick={() => open('My Account')}>
            <span>
              {user.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </span>
            <div>
              {user.name}
              <small>{user.role}</small>
            </div>
            <ChevronDown size={16} />
          </button>
        </header>
        <div className="content-scroll" ref={content}>
          <article>
            <div className="heading">
              <div>
                <h1>{home ? 'Inventory Overview' : page}</h1>
                {home && <p>Track your inventory, sales and rentals at a glance.</p>}
              </div>
              <div className="row">
                {(home || productsPage) && (
                  <button className="outline" onClick={() => go('Barcode Generator')}>
                    <Barcode />
                    Generate Barcode
                  </button>
                )}
                {primary}
              </div>
            </div>
            {!modal && alert}
            {home && <Dashboard {...{ data, go, productRow, device }} />}
            {bar && (
              <section>
                <h3>Generate barcodes</h3>
                <p>Print and attach a CAP label, then scan or select it when adding a product.</p>
                <form
                  className="row"
                  onSubmit={submit((v) => api('generate', v, (d) => print(d.generated)))}
                >
                  <Field
                    name="count"
                    label="Quantity"
                    type="number"
                    min="1"
                    max="100"
                    defaultValue="1"
                  />
                  <button disabled={busy}>Generate</button>
                  {!!batch.length && (
                    <button type="button" className="outline" onClick={() => window.print()}>
                      <Printer />
                      Print
                    </button>
                  )}
                </form>
                <div className="labels">
                  {batch.map((c) => (
                    <div key={c}>
                      <Label code={c} />
                      <button
                        className="link"
                        onClick={() => open(index[c] ? 'Product Details' : 'Add Product', c)}
                      >
                        {index[c] ? 'View product' : 'Add Product'} <ArrowRight />
                      </button>
                    </div>
                  ))}
                </div>
                <h3 id="list-start">Unused barcodes ({unused.length})</h3>
                {visibleRows.map((c) => (
                  <div className="rank" key={c}>
                    {c}
                    <button className="link" onClick={() => print([c])}>
                      Show label
                    </button>
                    <button onClick={() => open('Add Product', c)}>Add Product</button>
                  </div>
                ))}
                {pagination}
                <Field
                  label="Reprint any label"
                  name="reprint"
                  options={['', ...labels]}
                  value={batch.length === 1 ? batch[0] : ''}
                  onChange={(e) => {
                    print(e.target.value ? [e.target.value] : []);
                    content.current?.scrollTo(0, 0);
                  }}
                />
              </section>
            )}
            {(productsPage || stock || sales || rental) && (
              <section>
                <div className="between list-heading" id="list-start">
                  <h3 aria-live="polite">
                    {records.length} {unit}
                    {records.length === 1 ? '' : 's'}
                  </h3>
                  {stock && (
                    <div className="tabs" role="group" aria-label="Stock view">
                      {[false, true].map((full) => (
                        <button
                          key={String(full)}
                          className={fullHistory === full ? 'selected' : ''}
                          aria-pressed={fullHistory === full}
                          onClick={() => {
                            setFullHistory(full);
                            setListPage(1);
                          }}
                        >
                          {full ? 'History' : 'By product'} ({full ? history.length : latest.size})
                        </button>
                      ))}
                    </div>
                  )}
                  {productsPage && (
                    <button
                      className="link"
                      disabled={!condition && !status && !deviceQuery && !q}
                      onClick={() => {
                        setProductFilters({});
                        search('');
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                  {stock && (
                    <select
                      aria-label="Movement filter"
                      value={filter}
                      onChange={(e) => {
                        setFilter(e.target.value);
                        setListPage(1);
                      }}
                    >
                      <option value="">All movements</option>
                      {filters.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  )}
                </div>
                {stock && (
                  <p className="stock-hint">
                    {byProduct
                      ? 'Each CAP serial number appears once with its latest matching movement. Select a row for its full history.'
                      : 'Each row is one movement. The same product can appear more than once.'}
                  </p>
                )}
                {productsPage && (
                  <div className="product-filters" role="group" aria-label="Product filters">
                    <label>
                      Condition
                      <select name="condition" value={condition} onChange={changeProductFilter}>
                        <option value="">All conditions</option>
                        <option>Fresh</option>
                        <option>Refurbished</option>
                      </select>
                    </label>
                    <label>
                      Stock status
                      <select name="status" value={status} onChange={changeProductFilter}>
                        <option value="">All statuses</option>
                        {[...statuses].map((state) => (
                          <option key={state}>{state}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Device category
                      <span>
                        <Search size={16} aria-hidden="true" />
                        <input
                          type="search"
                          list="device-categories"
                          name="deviceQuery"
                          placeholder="Search devices..."
                          value={deviceQuery}
                          onChange={changeProductFilter}
                        />
                      </span>
                    </label>
                    <datalist id="device-categories">
                      {categories.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                )}
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        {(productsPage
                          ? [
                              'Product Name',
                              'CAP Serial No.',
                              'Serial No.',
                              'Category',
                              'Condition',
                              'Status',
                              'With Tax',
                              '',
                            ]
                          : [
                              'Product Name',
                              'CAP Serial No.',
                              byProduct ? 'Latest matching movement' : 'Movement',
                              ...(stock ? [byProduct ? 'Current status' : 'Status after movement'] : []),
                              'Date',
                              'Contact / Reference',
                              rental ? 'Rental period' : 'Recorded by',
                            ]
                        ).map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {productsPage
                        ? visibleRows.map((p) => productRow(p))
                        : visibleRows.map((e) => (
                            <tr key={e.id} onClick={() => open('Product Details', e.cap)}>
                              <td>{device(index[e.cap])}</td>
                              <td>{e.cap}</td>
                              <td>{e.kind}</td>
                              {stock && (
                                <td>
                                  <Badge value={byProduct ? index[e.cap].state : e.state} />
                                </td>
                              )}
                              <td>{e.day}</td>
                              <td>
                                {e.details.name || e.details.reference || e.details.supplier || '—'}
                              </td>
                              <td>{rental ? e.details.from + ' – ' + e.details.to : e.admin}</td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                  {productsPage && !records.length && (
                    <p className="no-products">No products match these filters.</p>
                  )}
                </div>
                {pagination}
              </section>
            )}
            {page === 'Manage Users' && (
              <section id="list-start">
                {visibleRows.map((u) => (
                  <div className="rank" key={u.id}>
                    <b>{u.name}</b>
                    {u.email}
                    <Badge value={u.role} />
                  </div>
                ))}
                {pagination}
              </section>
            )}
            {page === 'Import / Export' && (
              <section>
                <h3>Excel product details</h3>
                <p>
                  Use the template for new stock. Leave CAP Serial No. blank to generate labels
                  automatically. Each device needs a unique serial number. Imports add stock on hand
                  only.
                </p>
                <div className="row">
                  <button className="outline" onClick={() => excel('template')}>
                    <Download />
                    Download template
                  </button>
                  <button onClick={() => excel('export')}>
                    <Download />
                    Export products
                  </button>
                </div>
                <label>
                  Import new products (.xlsx)
                  <input
                    type="file"
                    accept=".xlsx"
                    onChange={(e) => {
                      if (e.target.files[0]) excel('import', e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </section>
            )}
          </article>
        </div>
        <DeveloperCredit />
      </main>
      {msg && (
        <div className="toast">
          <Check />
          {msg}
        </div>
      )}
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) open();
          }}
        >
          <section key={modal} className="dialog" role="dialog" aria-modal="true" aria-label={modal}>
            <div className="between">
              <h3>{modal}</h3>
              <button className="plain" aria-label="Close" onClick={() => open()}>
                <X />
              </button>
            </div>
            {modal === 'My Account' && (
              <>
                <p>
                  {user.name} · {user.role}
                </p>
                <p>{user.email}</p>
                <button onClick={() => api('logout')}>Log out</button>
              </>
            )}
            {modal === 'Notifications' && <Notifications {...{ alerts, open, go, search }} />}
            {modal === 'Create Admin' && (
              <form onSubmit={submit((v) => api('user', v, completed('Worker account created')))}>
                <Field label="Worker name" name="name" />
                <Field label="Email" name="email" type="email" />
                <Field
                  label="Password (10+ characters)"
                  name="password"
                  type="password"
                  minLength="10"
                />
                <button disabled={busy}>Create Admin</button>
              </form>
            )}
            {modal === 'Add Product' && (
              <form
                onSubmit={submit((v) => {
                  const config = {};
                  for (const k of specs[category])
                    if (v[k]) {
                      config[k] = v[k];
                      delete v[k];
                    }
                  api('add', { rows: [{ ...v, config }] }, () => {
                    go('Products');
                    notify('Product added');
                  });
                })}
              >
                <div className="two">
                  <Field
                    label="CAP Serial No."
                    name="cap"
                    list="codes"
                    placeholder="Scan or type barcode"
                    value={code}
                    onChange={(e) => choose(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.preventDefault();
                    }}
                  />
                  <datalist id="codes">
                    {unused.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </datalist>
                  <button
                    type="button"
                    disabled={busy}
                    className="outline"
                    onClick={() => api('generate', { count: 1 }, (d) => choose(d.generated[0]))}
                  >
                    <Barcode />
                    Generate Barcode
                  </button>
                  <Field label="Condition" name="condition" options={['Fresh', 'Refurbished']} />
                  <Field
                    label="Device category"
                    name="category"
                    options={categories}
                    onChange={(e) => cat(e.target.value)}
                  />
                  <Field label="Product name" name="name" />
                  <Field label="Product serial no." name="serial" />
                  <Field label="Location" name="location" defaultValue="Main Store" />
                  <Field label="Supplier for GRN" name="supplier" optional />
                </div>
                <h4>Configuration</h4>
                <div className="two" key={category}>
                  {specs[category].map((k) =>
                    k === 'Graphics' ? (
                      <Field
                        key={k}
                        label={k}
                        name={k}
                        options={['Without graphic card', 'With graphic card']}
                        value={graphics}
                        onChange={(e) => gpu(e.target.value)}
                      />
                    ) : k !== 'Graphics model' || graphics === 'With graphic card' ? (
                      <Field key={k} label={k} name={k} optional />
                    ) : null,
                  )}
                </div>
                <h4>Pricing</h4>
                <div className="two">
                  <Field
                    label="Price without tax (₹)"
                    name="price"
                    type="number"
                    min="0"
                    step=".01"
                    value={price}
                    onChange={(e) => cost(e.target.value)}
                  />
                  <Field
                    label="Tax (%)"
                    name="tax"
                    type="number"
                    min="0"
                    max="100"
                    step=".01"
                    value={tax}
                    onChange={(e) => rate(e.target.value)}
                  />
                </div>
                <div className="between">
                  <b>With tax · {taxed({ price, tax })}</b>
                  <button disabled={busy}>Save Product</button>
                </div>
              </form>
            )}
            {modal === 'Product Details' && p && (
              <div className="product-details">
                <div className="between product-summary">
                  {device(p, p.category + ' · ' + p.condition)}
                  <Badge value={p.state} />
                </div>
                <DetailFields
                  values={{
                    'CAP serial no.': p.cap,
                    'Product serial no.': p.serial,
                    Location: p.location,
                    ...p.config,
                  }}
                />
                <DetailFields
                  className="price-strip"
                  values={{
                    'Without tax': money(p.price),
                    Tax: Number(p.tax) + '%',
                    'With tax': taxed(p),
                  }}
                />
                {actions[p.state]?.length > 0 && (
                  <div className="stock-actions">
                    {actions[p.state].map((k) => {
                      const Icon = movementIcons[k] || Undo2;
                      return (
                        <button
                          key={k}
                          className={['Sell', 'Rental'].includes(k) ? 'primary-action' : 'outline'}
                          onClick={() => start(k, p.cap)}
                        >
                          <Icon />
                          {k}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="stock-history">
                  <h4>
                    <History size={17} />
                    Stock history
                  </h4>
                  {events
                    .filter((e) => e.cap === code)
                    .map((e) => (
                      <div className="history-item" key={e.id}>
                        <div className="between">
                          <div>
                            <b>{e.kind}</b> · {e.admin}
                          </div>
                          <time>{e.day}</time>
                        </div>
                        {Object.entries(e.details)
                          .filter(([, v]) => v)
                          .map(([k, v]) => (
                            <div className="history-field" key={k}>
                              <span>{k.replace(/([A-Z])/g, ' $1')}</span>
                              <div>{v}</div>
                            </div>
                          ))}
                      </div>
                    ))}
                </div>
              </div>
            )}
            {modal === 'Record Movement' && (
              <form
                onSubmit={submit((details) =>
                  api('move', { cap: code, kind, details }, completed(kind + ' recorded')),
                )}
              >
                <Field
                  label="Movement"
                  options={[...new Set(items)]}
                  value={kind}
                  onChange={(e) => {
                    move(e.target.value);
                    choose('');
                  }}
                />
                <Field
                  label="Product · CAP serial no. · product serial no."
                  options={['', ...moveItems.map((p) => p.cap + ' · ' + p.name + ' · ' + p.serial)]}
                  value={p ? code + ' · ' + p.name + ' · ' + p.serial : ''}
                  onChange={(e) => choose(e.target.value.split(' · ')[0])}
                />
                {['Sell', 'Rental'].includes(kind) ? (
                  <>
                    <h4>{kind === 'Sell' ? 'Seller' : 'Renter'} details</h4>
                    <div className="two">
                      <Field label="Name" name="name" />
                      <Field label="Company name" name="company" />
                      <Field label="Phone number" name="phone" type="tel" />
                      <Field label="Email" name="email" type="email" />
                      {kind === 'Rental' && (
                        <>
                          <Field label="Rental date from" name="from" type="date" defaultValue={today} />
                          <Field label="Rental date to" name="to" type="date" />
                        </>
                      )}
                    </div>
                    <Field label="Address" name="address" />
                  </>
                ) : (
                  <Field
                    key={kind}
                    name="reference"
                    label={
                      {
                        'Stock Transfer': 'Destination location',
                        'Asset Allocation': 'Employee name',
                        'Purchase Return': 'Supplier',
                        'Repair / Service': 'Service provider and issue',
                      }[kind] || 'Reason or reference'
                    }
                  />
                )}
                <div className="form-actions">
                  <button className="outline" type="button" onClick={() => open()}>
                    Cancel
                  </button>
                  <button disabled={busy || !p}>Confirm {kind}</button>
                </div>
              </form>
            )}
            {alert}
          </section>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);
