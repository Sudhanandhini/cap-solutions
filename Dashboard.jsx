import React, { useState } from 'react';
import { flow, rankProducts } from './inventory';
import {
  Boxes,
  PackagePlus,
  PackageMinus,
  PackageCheck,
  CalendarClock,
  ArrowRight,
  ChevronDown,
  CalendarDays,
} from 'lucide-react';
const colors = ['#82058f', '#ab52dc', '#537cf5', '#12b99e', '#ffa84a', '#ef6587', '#349dc3', '#8584a8'];
function Line({ series, max, small = false }) {
  const [hover, set] = useState(null);
  const w = small ? 100 : 600,
    h = small ? 44 : 190,
    n = series[0].values.length - 1;
  const x = (i) => (i * w) / n,
    y = (v) => h - (h * v) / max;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      onMouseMove={(e) =>
        !small &&
        set(
          Math.round(
            ((e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.clientWidth) *
              n,
          ),
        )
      }
      onMouseLeave={() => set(null)}
    >
      {series.map(({ values, color, id }) => {
        let d = 'M0 ' + y(values[0]);
        values.slice(1).forEach((v, i) => {
          const mid = x(i + 0.5);
          d += ` C${mid} ${y(values[i])} ${mid} ${y(v)} ${x(i + 1)} ${y(v)}`;
        });
        return (
          <g key={id}>
            <defs>
              <linearGradient id={id} x2="0" y2="1">
                <stop stopColor={color} stopOpacity=".2" />
                <stop offset="100%" stopColor={color} stopOpacity=".01" />
              </linearGradient>
            </defs>
            <path fill={`url(#${id})`} d={d + ' L' + w + ' ' + h + ' H0 Z'} />
            <path
              d={d}
              stroke={color}
              fill="none"
              strokeWidth={small ? 2 : 2.7}
              vectorEffect="non-scaling-stroke"
            />
            {!small &&
              values.map((v, i) => (
                <g key={i}>
                  <circle
                    cx={x(i)}
                    cy={y(v)}
                    r={hover === i ? 5 : 3.4}
                    stroke={color}
                    strokeWidth="2"
                    fill="white"
                  />
                  {hover === i && (
                    <text x={x(i)} y={y(v) - 10} textAnchor="middle" fill={color} fontWeight="600">
                      {v}
                    </text>
                  )}
                </g>
              ))}
          </g>
        );
      })}
    </svg>
  );
}
function Donut({ categories, products }) {
  const counts = new Map(categories.map((category) => [category, 0]));
  for (const { category } of products) {
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const items = [...counts]
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  let offset = 0;
  return (
    <section>
      <h3>Product Categories</h3>
      <div className="donutWrap">
        <div className="donut">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="50" stroke="#f4f2f6" strokeWidth="16" fill="none" />
            {items.map(([k, v], i) => {
              const start = offset;
              const len = (v * 100) / products.length;
              const gap = items.length === 1 ? 0 : Math.min(0.53, len / 4);
              offset += len;
              return (
                <circle
                  key={k}
                  cx="60"
                  cy="60"
                  r="50"
                  pathLength="100"
                  fill="none"
                  transform="rotate(-90 60 60)"
                  stroke={colors[i % colors.length]}
                  strokeWidth="16"
                  strokeDasharray={len - gap + ' 100'}
                  strokeDashoffset={-start}
                >
                  <title>
                    {k} · {v}
                  </title>
                </circle>
              );
            })}
          </svg>
          <div>
            <strong>{items.length}</strong>{items.length === 1 ? 'Category' : 'Categories'}
          </div>
        </div>
        <div className="legend">
          {!items.length && 'No products'}
          {items.map(([k, v], i) => (
            <div key={k}>
              <i style={{ background: colors[i % colors.length] }} />
              {k}
              <b>{v}</b>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export default function Dashboard({ data, go, productRow, device }) {
  const { products, events, today, categories } = data;
  const [days, period] = useState(7),
    [mode, tab] = useState('Sell');
  const series = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() + i - 29);
    const date = d.toISOString().slice(0, 10),
      entries = events.filter((e) => e.day === date);
    return {
      label: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }),
      incoming: entries.filter((e) => flow(e) > 0).length,
      outgoing: entries.filter((e) => flow(e) < 0).length,
      rentalChange:
        entries.filter((e) => e.kind === 'Rental').length -
        entries.filter((e) => e.kind === 'Rental Return').length,
      added: products.filter((p) => p.received === date).length,
    };
  });
  let total = products.length,
    rented = products.filter((p) => p.state === 'Rented').length,
    available = products.filter((p) => p.state === 'Stock on Hand').length;
  for (const d of [...series].reverse()) {
    d.total = total;
    d.hand = available;
    d.rented = rented;
    rented -= d.rentalChange;
    total -= d.added;
    available += d.outgoing - d.incoming;
  }
  const chart = series.slice(-days),
    step = Math.max(1, Math.ceil(Math.max(...chart.map((d) => Math.max(d.incoming, d.outgoing))) / 5));
  const ranked = rankProducts(products, events, mode);
  const count = (dir) => events.filter((e) => flow(e) === dir).length;
  return (
    <>
      <div className="metrics">
        {[
          ['Total Products', products.length, Boxes, '#850a94', 'total', 'Products', ''],
          ['Stock In', count(1), PackagePlus, '#0baa80', 'incoming', 'Stock Movements', 'Stock In'],
          ['Stock Out', count(-1), PackageMinus, '#f18a32', 'outgoing', 'Stock Movements', 'Stock Out'],
          [
            'Stock on Hand',
            series.at(-1).hand,
            PackageCheck,
            '#477ef6',
            'hand',
            'Products',
            'Stock on Hand',
          ],
          ['Rented', series.at(-1).rented, CalendarClock, '#8053d9', 'rented', 'Products', 'Rented'],
        ].map(([title, val, Icon, color, key, page, filter]) => (
          <section
            className="metric"
            key={key}
            style={{ '--c': color }}
            onClick={() => go(page, filter)}
          >
            <div>
              <span className="tile">
                <Icon size={23} />
              </span>
              {title}
            </div>
            <strong>{val.toLocaleString('en-IN')}</strong>
            <small>{page === 'Stock Movements' ? 'Movements' : 'Products'}</small>
            <div className="spark">
              <Line
                small
                series={[
                  {
                    values: series
                      .slice(-12)
                      .map((d) => d[key] - Math.min(...series.slice(-12).map((t) => t[key])) * 0.94),
                    color,
                    id: key,
                  },
                ]}
                max={
                  Math.max(1, ...series.slice(-12).map((d) => d[key])) -
                  Math.min(...series.slice(-12).map((d) => d[key])) * 0.94
                }
              />
            </div>
          </section>
        ))}
      </div>
      <div className="grid">
        <section>
          <div className="between">
            <h3>Stock Movement</h3>
            <label className="period">
              <CalendarDays size={15} />
              Last {days} days
              <ChevronDown size={14} />
              <select aria-label="Chart period" value={days} onChange={(e) => period(+e.target.value)}>
                {[7, 14, 30].map((n) => (
                  <option key={n} value={n}>
                    Last {n} days
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="keys">
            <i />
            Stock In
            <i />
            Stock Out
          </div>
          <div className="chart">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="rule" key={i} style={{ top: i * 20 + '%' }}>
                <span>{(5 - i) * step}</span>
              </div>
            ))}
            <Line
              series={[
                { values: chart.map((d) => d.incoming), color: colors[0], id: 'in' },
                { values: chart.map((d) => d.outgoing), color: '#13b99c', id: 'out' },
              ]}
              max={step * 5}
            />
            <div className="dates">
              {chart.map(
                (d, i) =>
                  i % Math.ceil(days / 7) === 0 && (
                    <span key={i} style={{ left: (i * 100) / (days - 1) + '%' }}>
                      {d.label}
                    </span>
                  ),
              )}
            </div>
          </div>
        </section>
        <Donut categories={categories} products={products} />
        <section className="recent">
          <div className="between">
            <h3>Recent Products</h3>
            <button className="link" onClick={() => go('Products')}>
              View all <ArrowRight size={16} />
            </button>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {['Product Name', 'CAP Serial No.', 'Condition', 'Status'].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>{products.slice(0, 5).map((p) => productRow(p, true))}</tbody>
            </table>
          </div>
        </section>
        <section>
          <div className="between">
            <h3>Top Products</h3>
            <div className="tabs">
              {['Sell', 'Rental'].map((m) => (
                <button key={m} className={mode === m ? 'selected' : ''} onClick={() => tab(m)}>
                  {m === 'Sell' ? 'Selling' : 'Rental'}
                </button>
              ))}
            </div>
          </div>
          {ranked.slice(0, 5).map(({ p, n }) => (
            <div key={p.name} className="rank">
              {device(p)}
              <b>
                {n} <small>{mode === 'Sell' ? 'sold' : 'rentals'}</small>
              </b>
            </div>
          ))}
          {!ranked.length && <p>No transactions yet</p>}
        </section>
      </div>
    </>
  );
}
