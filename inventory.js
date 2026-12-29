const modelKey = (product) => product.name.trim().toLowerCase();

const inbound = ['Stock In', 'Goods Receipt (GRN)', 'Sales Return', 'Rental Return'];
export const flow = (e) => (e.kind === 'Stock Transfer' ? 0 : inbound.includes(e.kind) ? 1 : -1);

// The API orders movements by descending ID, including multiple actions on the same date.
export function latestByCap(events) {
  const latest = new Map();
  for (const event of events) {
    if (!latest.has(event.cap)) latest.set(event.cap, event);
  }
  return latest;
}

export function rankProducts(products, events, kind) {
  const byCode = new Map(products.map((p) => [p.cap, p]));
  const groups = new Map();
  for (const event of events) {
    if (event.kind !== kind) continue;
    const p = byCode.get(event.cap);
    if (!p) continue;
    const key = modelKey(p);
    if (!groups.has(key)) groups.set(key, { p, n: 0 });
    groups.get(key).n++;
  }
  return [...groups.values()].sort((a, b) => b.n - a.n);
}

export function inventoryAlerts({ products, events, today }) {
  const sales = rankProducts(products, events, 'Sell');
  const available = new Set(products.filter((p) => p.state === 'Stock on Hand').map(modelKey));
  const unavailable = sales.filter(({ p, n }) => n === sales[0].n && !available.has(modelKey(p)));

  const latest = latestByCap(events);
  const rentals = [];
  for (const product of products) {
    const event = latest.get(product.cap);
    if (product.state !== 'Rented' || event?.kind !== 'Rental') continue;
    const days = (Date.parse(event.details.to) - Date.parse(today)) / 86400000;
    if (days <= 3) rentals.push({ product, details: event.details, days });
  }
  rentals.sort((a, b) => a.days - b.days);
  return { rentals, unavailable, count: rentals.length + unavailable.length };
}
