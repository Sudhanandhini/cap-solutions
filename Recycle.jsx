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
    const bin = page.startsWith('deleted-');
    return {
      box,
      toolbar: (
        <div className="bulk-tools">
          <label>{box(ids, 'Select page')} Select page</label>
          <small>{selected.length} selected</small>
          {!bin && (
            <button className="outline" onClick={() => ask({ mode: 'browse' })}>
              <RotateCcw />
              Restore
            </button>
          )}
          {bin && selected.length > 0 && (
            <button className="outline" disabled={!selected.length} onClick={() => act('restore')}>
              <RotateCcw />
              Restore selected
            </button>
          )}
          {(!bin || (purge && selected.length > 0)) && (
            <button
              className="outline danger"
              disabled={!selected.length}
              onClick={() => act(bin ? 'purge' : 'trash')}
            >
              <Trash2 />
              {bin ? 'Delete selected permanently' : 'Delete selected'}
            </button>
          )}
        </div>
      ),
    };
  };
}

export function DeletedRecords({ rows, type, canPurge, ask, Pagination, pageSize }) {
  const [q, search] = useState('');
  const [page, setPage] = useState(1);
  const selection = useSelection();
  const filtered = rows.filter((r) =>
    [r.cap, r.title, r.info, r.deleted_at, r.deleted_by]
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize);
  const bulk = selection(
    'deleted-' + type,
    visible.map((r) => r.item),
    type,
    ask,
    canPurge,
  );
  return (
    <>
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
      {visible.length > 0 && bulk.toolbar}
      {!visible.length && <p className="no-products">No deleted records in this view.</p>}
      {!!visible.length && (
        <div className="deleted-grid deleted-heading">
          <b>Item</b>
          <b>Deleted</b>
          <b>Actions</b>
        </div>
      )}
      {visible.map((r) => (
        <div className="deleted-grid" key={r.item}>
          <div className="select-record">
            {bulk.box([r.item], 'Select ' + r.cap)}
            <div>
              <b>
                {r.title} · {r.cap}
              </b>
              <small>{r.info}</small>
            </div>
          </div>
          <div>
            {r.deleted_at}
            <small>{r.deleted_by}</small>
          </div>
          <div className="row">
            <button className="outline" onClick={() => ask({ mode: 'restore', type, ids: [r.item] })}>
              <RotateCcw />
              Restore
            </button>
            {canPurge && (
              <button
                className="outline danger"
                onClick={() => ask({ mode: 'purge', type, ids: [r.item] })}
              >
                Delete permanently
              </button>
            )}
          </div>
        </div>
      ))}
      <Pagination total={filtered.length} current={current} onChange={setPage} />
    </>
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
          clear?.();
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
              ? 'Confirm deletion'
              : 'Confirm restore'}
        </button>
      </div>
    </form>
  );
}
