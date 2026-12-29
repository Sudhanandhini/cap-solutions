import React from 'react';
import { CalendarClock, PackageMinus, ChevronRight } from 'lucide-react';

function deadline(days) {
  if (days < 0) return 'Overdue';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return 'Due in ' + days + ' days';
}

export default function Notifications({ alerts, open, go, search }) {
  return (
    <div className="alerts">
      <h4>Rental returns</h4>
      {alerts.rentals.map(({ product, details, days }) => (
        <button key={product.cap} onClick={() => open('Product Details', product.cap)}>
          <CalendarClock />
          <span>
            <b>
              {product.name} · {product.cap}
            </b>
            <small>
              {details.name} · Return date {details.to}
            </small>
          </span>
          <strong className={days < 0 ? 'urgent' : ''}>{deadline(days)}</strong>
          <ChevronRight />
        </button>
      ))}
      {!alerts.rentals.length && <p>No overdue rentals or returns due in the next 3 days.</p>}
      <h4>Top-selling products</h4>
      {alerts.unavailable.map(({ p, n }) => (
        <button
          key={p.name}
          onClick={() => {
            go('Products');
            search(p.name);
          }}
        >
          <PackageMinus />
          <span>
            <b>{p.name}</b>
            <small>{n} sold · 0 on hand</small>
          </span>
          <strong className="urgent">Out of stock</strong>
          <ChevronRight />
        </button>
      ))}
      {!alerts.unavailable.length && <p>No stock alerts for top-selling products.</p>}
    </div>
  );
}
