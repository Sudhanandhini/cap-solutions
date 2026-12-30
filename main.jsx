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
  Download,
  Wrench,
  PackageMinus,
  Undo2,
  Trash2,
  Pencil,
  History,
  DatabaseBackup,
  FileSpreadsheet,
  Layers,
  ChevronRight,
  Check,
} from 'lucide-react';
import BarcodePanel from './BarcodePanel';
import sidebarLogo from './cap-solutions.svg';
import Dashboard from './Dashboard';
import { flow, inventoryAlerts, latestByCap } from './inventory';
import Notifications from './Notifications';
import Backups from './Backups';
import { useSelection, DeletedRecords, ConfirmRecords } from './Recycle';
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
  ['Backups', DatabaseBackup],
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

function ContactFields({ kind, details = {}, today }) {
  return (
    <>
      <h4>{kind === 'Sell' ? 'Seller' : 'Renter'} details</h4>
      <div className="two">
        <Field label="Name" name="name" defaultValue={details.name} />
        <Field label="Company name" name="company" defaultValue={details.company} />
        <Field label="Phone number" name="phone" type="tel" defaultValue={details.phone} />
        <Field label="Email" name="email" type="email" defaultValue={details.email} />
        {kind === 'Rental' && (
          <>
            <Field
              label="Rental date from"
              name="from"
              type="date"
              defaultValue={details.from || today}
            />
            <Field label="Rental date to" name="to" type="date" defaultValue={details.to} />
          </>
        )}
      </div>
      <Field label="Address" name="address" defaultValue={details.address} />
    </>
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
          style={{ textDecoration: 'none', color: '#7d038c' }}
        >
          Manithas Technology PVT Ltd.
        </a>
      </span>
    </footer>
  );
}

const PAGE_SIZE = 10;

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
  if (action === 'barcodePdf' && res.ok && res.headers.get('content-type') === 'application/pdf')
    return res.blob();
  if (
    action === 'downloadBackup' &&
    res.ok &&
    res.headers.get('content-type') === 'application/octet-stream'
  ) {
    return res.blob();
  }
  const result = await res.json();
  if (result.error) throw Error(result.error);
  return result;
}

function DeviceFilter({ categories, value, onChange }) {
  const [expanded, expand] = useState(false);
  const [active, highlight] = useState(-1);
  const choices = categories.filter((c) => c.toLowerCase().includes(value.trim().toLowerCase()));
  function select(category) {
    onChange(category);
    expand(false);
    highlight(-1);
  }
  function keyDown(e) {
    if (e.key === 'Escape') {
      expand(false);
      highlight(-1);
    } else if (e.key === 'Enter' && expanded && choices.length) {
      e.preventDefault();
      select(choices[Math.max(0, active)]);
    } else if (['ArrowDown', 'ArrowUp'].includes(e.key) && choices.length) {
      e.preventDefault();
      expand(true);
      const next =
        e.key === 'ArrowDown'
          ? (active + 1) % choices.length
          : active <= 0
            ? choices.length - 1
            : active - 1;
      highlight(next);
      requestAnimationFrame(() =>
        document.getElementById('device-' + next)?.scrollIntoView({ block: 'nearest' }),
      );
    }
  }
  return (
    <div className="device-filter">
      <label>
        Device category
        <span>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            role="combobox"
            aria-expanded={expanded}
            aria-controls="device-categories"
            aria-autocomplete="list"
            aria-activedescendant={expanded && active >= 0 ? 'device-' + active : undefined}
            name="deviceQuery"
            autoComplete="off"
            placeholder="Search devices..."
            value={value}
            onFocus={() => expand(true)}
            onClick={() => expand(true)}
            onBlur={() => {
              expand(false);
              highlight(-1);
            }}
            onKeyDown={keyDown}
            onChange={(e) => {
              onChange(e.target.value);
              highlight(-1);
              expand(true);
            }}
          />
          {!value && <ChevronDown size={16} aria-hidden="true" />}
        </span>
      </label>
      {expanded && (
        <div role="listbox" aria-label="Device categories" id="device-categories">
          {choices.map((c, i) => (
            <div
              key={c}
              role="option"
              id={'device-' + i}
              aria-selected={active === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(c)}
            >
              {c}
            </div>
          ))}
          {!choices.length && (
            <div role="option" aria-disabled="true">
              No matching devices
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function App() {
  const selection = useSelection();
  const [pending, setPending] = useState(null);
  function ask(request) {
    if (request.mode === 'browse') return open(deletedTitle);
    const rows = request.type === 'movement' ? [...(data.trash || []), ...data.events] : [];
    const summary = request.ids.map((id) => {
      const row = rows.find((r) => (r.id ?? r.item) === id);
      return row ? [row.kind || row.title, row.cap, row.day || row.info].join(' · ') : id;
    });
    setPending({ ...request, summary });
    open(
      { trash: 'Delete records', restore: 'Restore records', purge: 'Delete permanently' }[request.mode],
    );
  }
  const [data, set] = useState(null),
    [page, pageTo] = useState('Dashboard'),
    [modal, show] = useState(''),
    [editId, setEditId] = useState(null),
    [q, setQuery] = useState(''),
    [filter, setFilter] = useState(''),
    [movementDates, setMovementDates] = useState({}),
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
    [graphics, gpu] = useState('Without graphic card');
  const previousPage = useRef(page),
    input = useRef(),
    content = useRef(),
    timer = useRef();
  function open(m = '', cap = '', eventId = null) {
    setEditId(eventId);
    if (m === 'Edit Product') {
      const product = index[cap];
      cost(product.price);
      rate(product.tax);
      cat(product.category);
      gpu(
        product.config.Graphics ||
          (product.config['Graphics model'] ? 'With graphic card' : 'Without graphic card'),
      );
    }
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
  function changeProductFilter(name, value) {
    setProductFilters((previous) => ({ ...previous, [name]: value }));
    setListPage(1);
  }
  function changeMovementDates(dates) {
    setMovementDates(dates);
    setListPage(1);
  }
  function go(p, f = '') {
    open();
    pageTo(p);
    setFilter(p === 'Stock Movements' ? f : '');
    setMovementDates({});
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
      if (action === 'logout' || action === 'login') {
        go('Dashboard');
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
    const enteredDashboard = page === 'Dashboard' && previousPage.current !== page;
    previousPage.current = page;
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
    if (enteredDashboard || modal === 'Notifications') refresh();
    const interval = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(interval);
      controller.abort();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [data?.user?.id, busy, modal, page]);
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
  const reserved = new Set((data.trash || []).filter((r) => r.type === 'product').map((r) => r.cap));
  const index = Object.fromEntries(products.map((p) => [p.cap, p])),
    p = index[code],
    unused = labels.filter((l) => !index[l] && !reserved.has(l));
  const editing = modal === 'Edit Product' ? p : null;
  const transaction = editId && events.find((e) => e.cap === code && e.id === editId);
  function backToProduct() {
    open('Product Details', code);
  }
  function savedEdit() {
    backToProduct();
    notify('Changes saved');
  }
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
      <td>
        {productsPage ? (
          <div className="select-record">
            {bulk.box([p.cap], 'Select ' + p.cap)}
            {device(p)}
          </div>
        ) : (
          device(p)
        )}
      </td>
      <td data-label="CAP serial">{p.cap}</td>
      {!short && (
        <>
          <td data-label="Serial no.">{p.serial}</td>
          <td data-label="Category">{p.category}</td>
        </>
      )}
      <td data-label="Condition">
        <Badge value={p.condition} />
      </td>
      <td data-label="Status">
        <Badge value={p.state} />
      </td>
      {!short && (
        <>
          <td data-label="With tax">{taxed(p)}</td>
          <td className="row-arrow">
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
  const digits = (value) => String(value ?? '').replace(/\D/g, '');
  const phone = /^[+()\d\s.-]+$/.test(q) ? digits(q) : '';
  const phoneMatches = (e) => phone && digits(e.details?.phone).includes(phone);
  const phoneCaps = new Set(phone ? events.filter(phoneMatches).map((e) => e.cap) : []);
  const filtered = products.filter(
    (p) =>
      (!condition || p.condition === condition) &&
      (!status || p.state === status) &&
      p.category.toLowerCase().includes(deviceTerm) &&
      (matches(p, q) || phoneCaps.has(p.cap)),
  );
  const { from = '', to = '' } = movementDates;
  const invalidDates = Boolean(from && to && from > to);
  const history = events.filter(
    (e) =>
      (!stock || ((!from || e.day >= from) && (!to || e.day <= to))) &&
      (stock
        ? !filter ||
          (filter === 'Stock In'
            ? flow(e) > 0
            : filter === 'Stock Out'
              ? flow(e) < 0
              : e.kind === filter)
        : sales
          ? e.kind === 'Sell'
          : e.kind === 'Rental') &&
      (matches([e, index[e.cap].name, index[e.cap].serial], q) || phoneMatches(e)),
  );
  const byProduct = stock && !fullHistory;
  const latest = stock ? latestByCap(history) : null;
  const records =
    page === 'Manage Users'
      ? users
      : productsPage
        ? filtered
        : byProduct
          ? [...latest.values()]
          : history;
  const unit = productsPage || byProduct ? 'product' : stock ? 'movement' : sales ? 'sale' : 'rental';
  const current = Math.min(listPage, Math.max(1, Math.ceil(records.length / PAGE_SIZE)));
  const visibleRows = records.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const receipts = new Map(events.map((e) => [e.cap, e.id]));
  const removable = (e) => receipts.get(e.cap) !== e.id;
  const deletedTitle = 'Deleted ' + (bar ? 'barcodes' : page.toLowerCase());
  const deletedType = bar ? 'label' : productsPage ? 'product' : 'movement';
  const deletedRows = (data.trash || []).filter(
    (r) => r.type === deletedType && (!sales || r.title === 'Sell') && (!rental || r.title === 'Rental'),
  );
  const finishChange = () => {
    open(pending.mode === 'trash' ? '' : deletedTitle);
    notify(
      { trash: 'Records deleted', restore: 'Records restored', purge: 'Permanently deleted' }[
        pending.mode
      ],
    );
  };
  const bulk = selection(
    page + fullHistory,
    productsPage ? visibleRows.map((p) => p.cap) : visibleRows.filter(removable).map((e) => e.id),
    productsPage ? 'product' : 'movement',
    ask,
  );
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
            ['Manage Users', 'Backups'].includes(n) && user.role !== 'Super Admin' ? null : (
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
              aria-label="Search products"
              value={q}
              onChange={(e) => {
                if (!productsPage && !stock && !sales && !rental) go('Products');
                search(e.target.value);
              }}
            />
            {q ? (
              <button className="plain" aria-label="Clear search" onClick={() => search('')}>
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
            {page === 'Backups' && user.role === 'Super Admin' && (
              <Backups request={requestInventory} today={today} />
            )}
            {home && <Dashboard {...{ data, go, productRow, device }} />}
            {bar && (
              <BarcodePanel
                {...{ data, index, open, api, busy, content, Pagination, notify, ask, reserved }}
                pageSize={PAGE_SIZE}
                request={requestInventory}
              />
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
                </div>
                {stock && (
                  <div className="movement-filters" role="group" aria-label="Movement filters">
                    <label>
                      Movement type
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
                    </label>
                    <label>
                      From date
                      <input
                        type="date"
                        value={from}
                        max={to || undefined}
                        aria-invalid={invalidDates}
                        onChange={(e) => changeMovementDates({ from: e.target.value, to })}
                      />
                    </label>
                    <label>
                      To date
                      <input
                        type="date"
                        value={to}
                        min={from || undefined}
                        aria-invalid={invalidDates}
                        onChange={(e) => changeMovementDates({ from, to: e.target.value })}
                      />
                    </label>
                    <button
                      className="outline"
                      disabled={!from && !to}
                      onClick={() => changeMovementDates({})}
                    >
                      Clear dates
                    </button>
                  </div>
                )}
                {stock && invalidDates && (
                  <p role="alert">Choose a To date on or after the From date.</p>
                )}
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
                      Phone or serial number
                      <span>
                        <Search size={16} aria-hidden="true" />
                        <input
                          type="search"
                          name="productSearch"
                          placeholder="Phone, serial or CAP no."
                          value={q}
                          onChange={(e) => search(e.target.value)}
                        />
                      </span>
                    </label>
                    <label>
                      Condition
                      <select
                        name="condition"
                        value={condition}
                        onChange={(e) => changeProductFilter('condition', e.target.value)}
                      >
                        <option value="">All conditions</option>
                        <option>Fresh</option>
                        <option>Refurbished</option>
                      </select>
                    </label>
                    <label>
                      Stock status
                      <select
                        name="status"
                        value={status}
                        onChange={(e) => changeProductFilter('status', e.target.value)}
                      >
                        <option value="">All statuses</option>
                        {[...statuses].map((state) => (
                          <option key={state}>{state}</option>
                        ))}
                      </select>
                    </label>
                    <DeviceFilter
                      categories={categories}
                      value={deviceQuery}
                      onChange={(value) => changeProductFilter('deviceQuery', value)}
                    />
                  </div>
                )}
                {bulk.toolbar}
                {stock && (
                  <small>Opening receipts belong to their products. Use Products to delete them.</small>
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
                              <td>
                                <div className="select-record">
                                  {bulk.box(
                                    removable(e) ? [e.id] : [],
                                    'Select ' + e.kind + ' ' + e.cap,
                                  )}
                                  {device(index[e.cap])}
                                </div>
                              </td>
                              <td data-label="CAP serial">{e.cap}</td>
                              <td data-label="Movement">{e.kind}</td>
                              {stock && (
                                <td data-label={byProduct ? 'Current status' : 'Status after'}>
                                  <Badge value={byProduct ? index[e.cap].state : e.state} />
                                </td>
                              )}
                              <td data-label="Date">{e.day}</td>
                              <td data-label="Reference">
                                {e.details.name || e.details.reference || e.details.supplier || '—'}
                              </td>
                              <td data-label={rental ? 'Rental period' : 'Recorded by'}>
                                {rental ? e.details.from + ' – ' + e.details.to : e.admin}
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                  {productsPage && !records.length && (
                    <p className="no-products">No products match these filters.</p>
                  )}
                  {stock && !invalidDates && !records.length && (
                    <p className="no-products">No stock movements match these filters.</p>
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
          <section
            key={modal}
            className={modal === deletedTitle ? 'dialog deleted-dialog' : 'dialog'}
            role="dialog"
            aria-modal="true"
            aria-label={modal}
          >
            <div className="between">
              <h3>{modal}</h3>
              {modal === 'Product Details' && p && (
                <button className="outline edit-product" onClick={() => open('Edit Product', code)}>
                  <Pencil />
                  Edit Product
                </button>
              )}
              <button className="plain" aria-label="Close" onClick={() => open()}>
                <X />
              </button>
            </div>
            {modal === deletedTitle && (
              <DeletedRecords
                rows={deletedRows}
                type={deletedType}
                canPurge={user.role === 'Super Admin'}
                {...{ ask, Pagination }}
                pageSize={PAGE_SIZE}
              />
            )}
            {pending && ['Delete records', 'Restore records', 'Delete permanently'].includes(modal) && (
              <ConfirmRecords
                {...{ pending, submit, api, busy }}
                cancel={() => open(pending.mode === 'trash' ? '' : deletedTitle)}
                done={finishChange}
              />
            )}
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
            {(modal === 'Add Product' || editing) && (
              <form
                onSubmit={submit((v) => {
                  const config = {};
                  for (const k of specs[category])
                    if (v[k]) {
                      config[k] = v[k];
                      delete v[k];
                    }
                  if (editing) {
                    if (editing.category === category) {
                      for (const [key, value] of Object.entries(editing.config)) {
                        if (!specs[category].includes(key)) config[key] = value;
                      }
                    }
                    return api('editProduct', { ...v, cap: code, config }, savedEdit);
                  }
                  api('add', { rows: [{ ...v, config }] }, () => {
                    go('Products');
                    notify('Product added');
                  });
                })}
              >
                <div className="two">
                  {editing ? (
                    <>
                      <Field label="CAP Serial No." value={code} readOnly />
                      <Field label="Location" value={editing.location} readOnly />
                    </>
                  ) : (
                    <>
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
                    </>
                  )}
                  <Field
                    label="Condition"
                    name="condition"
                    defaultValue={editing?.condition}
                    options={['Fresh', 'Refurbished']}
                  />
                  <Field
                    label="Device category"
                    name="category"
                    options={categories}
                    value={category}
                    onChange={(e) => cat(e.target.value)}
                  />
                  <Field label="Product name" name="name" defaultValue={editing?.name} />
                  <Field label="Product serial no." name="serial" defaultValue={editing?.serial} />
                  {!editing && (
                    <>
                      <Field label="Location" name="location" defaultValue="Main Store" />
                      <Field label="Supplier for GRN" name="supplier" optional />
                    </>
                  )}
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
                      <Field
                        key={k}
                        label={k}
                        name={k}
                        defaultValue={editing?.category === category ? editing.config[k] : undefined}
                        optional
                      />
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
                  <div className="row">
                    {editing && (
                      <button type="button" className="outline" onClick={backToProduct}>
                        Cancel
                      </button>
                    )}
                    <button disabled={busy}>{editing ? 'Save Changes' : 'Save Product'}</button>
                  </div>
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
                  }}
                />
                {Object.keys(p.config).length > 0 && (
                  <DetailFields className="spec-fields" values={p.config} />
                )}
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
                        <div className="history-heading">
                          <div>
                            <b>{e.kind}</b> · {e.admin}
                          </div>
                          <time>{e.day}</time>
                          {['Sell', 'Rental'].includes(e.kind) && (
                            <button
                              className="link"
                              onClick={() =>
                                open(e.kind === 'Sell' ? 'Edit Sale' : 'Edit Rental', code, e.id)
                              }
                            >
                              <Pencil />
                              {e.kind === 'Sell' ? 'Edit Sale' : 'Edit Rental'}
                            </button>
                          )}
                        </div>
                        <div className="history-fields">
                          {Object.entries(e.details)
                            .filter(([, v]) => v)
                            .map(([k, v]) => (
                              <div className="history-field" key={k}>
                                <span>
                                  {{ from: 'Rental from', to: 'Rental to' }[k] ||
                                    k.replace(/([A-Z])/g, ' $1')}
                                </span>
                                <div>{v}</div>
                              </div>
                            ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
            {transaction && (
              <form
                onSubmit={submit((details) =>
                  api('editTransaction', { id: transaction.id, cap: code, details }, savedEdit),
                )}
              >
                <div className="between product-summary">
                  {device(p, p.cap + ' · ' + p.serial)}
                  <time>{transaction.day}</time>
                </div>
                <ContactFields kind={transaction.kind} details={transaction.details} today={today} />
                <div className="form-actions">
                  <button className="outline" type="button" onClick={backToProduct}>
                    Cancel
                  </button>
                  <button disabled={busy}>Save Changes</button>
                </div>
              </form>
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
                  <ContactFields kind={kind} today={today} />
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
