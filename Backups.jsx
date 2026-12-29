import React, { useEffect, useState } from 'react';
import { DatabaseBackup, Download, RefreshCw, ShieldCheck } from 'lucide-react';

export default function Backups({ request, today, demo }) {
  const [listing, setListing] = useState(null);
  const [selected, select] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function run(action, fields, signal) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await request(action, fields, signal);
      if (result instanceof Blob) {
        const url = URL.createObjectURL(result);
        const link = document.createElement('a');
        link.href = url;
        link.download = listing.database + '-inventory-' + fields.date + '.sql';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        select('');
      } else if (result.files) {
        setListing(result);
        if (action === 'backupNow') setMessage('Today’s database backup was saved.');
      } else throw new Error('Sign in again to access backups.');
    } catch (err) {
      if (!signal?.aborted) setError(err.message);
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    run('backups', {}, controller.signal);
    return () => controller.abort();
  }, [today]);

  return (
    <section className="backup-panel">
      <div className="between">
        <h3>
          <DatabaseBackup size={21} /> Database backups
        </h3>
        <div className="row">
          <button className="outline" disabled={busy} onClick={() => run('backups')}>
            <RefreshCw />
            Refresh
          </button>
          <button disabled={busy} onClick={() => run('backupNow')}>
            <DatabaseBackup />
            Back up now
          </button>
        </div>
      </div>
      <p>
        Each SQL backup includes every table and all its rows, including barcode PDFs, products,
        labels, stock movements and users. A verified backup replaces today’s file. The seven most
        recent backup dates are kept.
      </p>
      {listing && (
        <>
          <dl className="detail-fields backup-info">
            <div>
              <dt>Database</dt>
              <dd>{listing.database}</dd>
            </div>
            <div>
              <dt>Daily target (IST)</dt>
              <dd>{demo ? '2:05 AM' : '2:00 AM'}</dd>
            </div>
            <div>
              <dt>Last scheduled backup (IST)</dt>
              <dd>{listing.lastScheduled || 'No scheduled run recorded'}</dd>
            </div>
          </dl>
          <p className="backup-warning">
            Keep SQL files private. They include customer information and password hashes. Store a
            protected copy off this computer.
          </p>
          {listing.files.length === 0 && <p>No backups saved yet.</p>}
          {listing.files.map((file) => (
            <div key={file.date} className="backup-file">
              <div className="rank">
                <span>
                  <ShieldCheck size={18} />
                  {file.date} · {file.time} IST
                </span>
                <small>{(file.bytes / 1024).toFixed(1)} KB</small>
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => {
                    select(file.date);
                    setError('');
                    setMessage('');
                  }}
                >
                  <Download />
                  Download SQL
                </button>
              </div>
              {selected === file.date && (
                <form
                  className="row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const password = new FormData(event.currentTarget).get('password');
                    event.currentTarget.reset();
                    run('downloadBackup', { date: file.date, password });
                  }}
                >
                  <label>
                    Confirm your password
                    <input name="password" type="password" autoComplete="current-password" required />
                  </label>
                  <button disabled={busy}>Download</button>
                  <button type="button" className="outline" onClick={() => select('')}>
                    Cancel
                  </button>
                </form>
              )}
            </div>
          ))}
        </>
      )}
      {busy && <p role="status">Working…</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
