import React, { useEffect, useState } from 'react';
import { DatabaseBackup, Download, RefreshCw, ShieldCheck } from 'lucide-react';

export default function Backups({ request, today }) {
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
        if (action === 'backupNow') {
          setMessage('Today’s database backup was saved locally.');
        } else if (action === 'syncBackups') {
          if (result.oneDrive === 'pending') setError('OneDrive copy failed. Local backups are safe.');
          else setMessage('All listed SQL files were verified in the OneDrive sync folder.');
        }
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
        labels, stock movements and users. The admin panel and OneDrive keep the four most recent
        backup dates, including both daily snapshots and any manual backups.
      </p>
      {listing && (
        <>
          <dl className="detail-fields backup-info">
            <div>
              <dt>Database</dt>
              <dd>{listing.database}</dd>
            </div>
            <div>
              <dt>Daily backups (IST)</dt>
              <dd>1:00 PM and 10:00 PM</dd>
            </div>
            <div>
              <dt>Last scheduled backup (IST)</dt>
              <dd>{listing.lastScheduled || 'No scheduled run recorded'}</dd>
            </div>
          </dl>
          {listing.oneDrive && (
            <p>
              <button className="link" disabled={busy || !listing.files.length} onClick={() => run('syncBackups')}>
                Sync to OneDrive
              </button>{' '}
              OneDrive · Backup Database / Cap-solution ·{' '}
              {listing.oneDrive === 'pending'
                ? 'Copy pending. Check the OneDrive work account and synced folder.'
                : `Last copied to the sync folder at ${listing.oneDrive} IST. Check OneDrive for upload status.`}
            </p>
          )}
          <p className="backup-warning">
            Keep SQL files private. They include customer information and password hashes. Store a
            protected copy off this computer.
          </p>
          {listing.files.length === 0 && <p>No backups saved yet.</p>}
          {listing.files.map((file) => (
            <div key={file.id} className="backup-file">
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
                    select(file.id);
                    setError('');
                    setMessage('');
                  }}
                >
                  <Download />
                  Download SQL
                </button>
              </div>
              {selected === file.id && (
                <form
                  className="row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const password = new FormData(event.currentTarget).get('password');
                    event.currentTarget.reset();
                    run('downloadBackup', { date: file.id, password });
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
