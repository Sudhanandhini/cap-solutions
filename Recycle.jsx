import React, { useState } from 'react';
import { Trash2, RotateCcw } from 'lucide-react';

export function useSelection() {
  const [selection, set] = useState({ scope: '', ids: [] });
  return function controls(page, ids, type, ask, purge = false) {
    const scope = JSON.stringify([page, ids]);
    const selected = selection.scope === scope ? selection.ids : [];
    const update = (next) => set({ scope, ids: next });
    const toggle = (values, checked) =>
      update(
        checked ? [...new Set([...selected, ...values])] : selected.filter((v) => !values.includes(v)),
      );
    function box(values, label) {
      const checked = values.filter((v) => selected.includes(v)).length;
      return (
        <input
          type="checkbox"
          className="bulk-check"
          aria-label={label}
          disabled={!values.length}
          checked={!!checked && checked === values.length}
          ref={(el) => {
            if (el) el.indeterminate = checked > 0 && checked < values.length;
          }}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => toggle(values, e.target.checked)}
        />
      );
    }
    const act = (mode) => ask({ mode, type, ids: selected, clear: () => update([]) });
    const bin = page.startsWith('bin-');
    return {
      box,
      toolbar: (
        <div className="bulk-tools">
          <label>{box(ids, 'Select page')} Select page</label>
          <small>{selected.length} selected</small>
          {bin && (
            <button className="outline" disabled={!selected.length} onClick={() => act('restore')}>
              <RotateCcw />
              Restore
            </button>
          )}
          {(!bin || purge) && (
            <button
              className="outline danger"
              disabled={!selected.length}
              onClick={() => act(bin ? 'purge' : 'trash')}
            >
              <Trash2 />
              {bin ? 'Delete permanently' : 'Delete selected'}
            </button>
          )}
        </div>
      ),
    };
  };
}

export function RecycleBin({ data, ask, Pagination, pageSize }) {
  const rows = data.trash || [];
  const [type, choose] = useState(rows[0]?.type || 'product');
  const [q, search] = useState('');
  const [page, setPage] = useState(1);
  const selection = useSelection();
  const filtered = rows.filter(
    (r) =>
      r.type === type &&
      [r.cap, r.title, r.info, r.deleted_at].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize);
  const bulk = selection(
    'bin-' + type,
    visible.map((r) => r.item),
    type,
    ask,
    data.user.role === 'Super Admin',
  );
  return (
    <section>
      <div className="row bin-filters">
        <select
          aria-label="Deleted record type"
          value={type}
          onChange={(e) => {
            choose(e.target.value);
            setPage(1);
            search('');
          }}
        >
          {Object.entries({
            product: 'Products',
            movement: 'Movements, sales & rentals',
            label: 'Barcodes',
          }).map(([key, title]) => (
            <option key={key} value={key}>
              {title} ({rows.filter((r) => r.type === key).length})
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search deleted records"
          placeholder="Search deleted records"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            setPage(1);
          }}
        />
      </div>
      {bulk.toolbar}
      {!visible.length && <p className="no-products">No deleted records in this view.</p>}
      {visible.map((r) => (
        <div className="rank bin-row" key={r.item}>
          {bulk.box([r.item], 'Select ' + r.cap)}
          <div>
            <b>
              {r.title} · {r.cap}
            </b>
            <small>{r.info}</small>
          </div>
          <small>Deleted {r.deleted_at}</small>
        </div>
      ))}
      <Pagination total={filtered.length} current={current} onChange={setPage} />
    </section>
  );
}

export function ConfirmRecords({ pending, submit, api, busy, done, cancel }) {
  const { type, mode, ids, clear } = pending;
  const permanent = mode === 'purge';
  const noun = { product: 'product', movement: 'movement', label: 'barcode' }[type];
  return (
    <form
      onSubmit={submit(({ password }) =>
        api('recycle', { type, mode, ids, password }, () => {
          clear();
          done();
        }),
      )}
    >
      <p>
        {ids.length} {noun}
        {ids.length === 1 ? '' : 's'} selected
      </p>
      <small className="bulk-summary">{pending.summary.join(', ')}</small>
      <p>
        {type === 'product'
          ? permanent
            ? 'All related movements, sales and rentals will also be erased. The barcode will become available.'
            : 'The product and its active stock history move together. Its barcode stays reserved.'
          : type === 'movement'
            ? 'Stock status and location will be recalculated. Sales and rentals include their linked returns.'
            : 'The affected batch PDFs will be updated to match the remaining active labels.'}
      </p>
      {permanent && (
        <>
          <strong>This cannot be undone in the app.</strong>
          <label>
            Super Admin password
            <input type="password" name="password" autoComplete="current-password" required />
          </label>
        </>
      )}
      <div className="form-actions">
        <button className="outline" type="button" onClick={cancel}>
          Cancel
        </button>
        <button disabled={busy}>
          {permanent
            ? 'Confirm permanent deletion'
            : mode === 'trash'
              ? 'Move to recycle bin'
              : 'Confirm restore'}
        </button>
      </div>
    </form>
  );
}
