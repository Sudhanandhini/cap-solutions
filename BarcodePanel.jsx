import React, { useState } from 'react';
import { ArrowRight, Download, FileText, Printer, Search } from 'lucide-react';
import JsBarcode from 'jsbarcode';
import { useSelection } from './Recycle';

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

export default function BarcodePanel({
  data,
  index,
  open,
  api,
  request,
  busy,
  content,
  Pagination,
  pageSize,
  notify,
  ask,
  reserved,
}) {
  const selection = useSelection();
  const { labels, pdfs = [] } = data;
  const [archive, setArchive] = useState(false);
  const [query, search] = useState('');
  const [status, filter] = useState('');
  const [date, setDate] = useState('');
  const [previewCodes, preview] = useState([]);
  const batch = previewCodes.filter((code) => labels.includes(code) && !reserved.has(code));
  const [manual, type] = useState('');
  const [quantity, count] = useState('1');
  const [page, setPage] = useState(1);
  const [error, fail] = useState('');
  const term = query.trim().toLowerCase();
  const byCode = new Map();
  for (const pdf of pdfs) for (const code of pdf.codes) byCode.set(code, pdf);
  function matches(code) {
    const p = index[code];
    const assigned = p || reserved.has(code);
    if ((status === 'Used' && !assigned) || (status === 'Unused' && assigned)) return false;
    if (date && !byCode.get(code)?.created.startsWith(date)) return false;
    return [code, p?.name, p?.serial, p?.category].some((value) => value?.toLowerCase().includes(term));
  }
  const results = archive ? pdfs.filter((pdf) => pdf.codes.some(matches)) : labels.filter(matches);
  const current = Math.max(1, Math.min(page, Math.ceil(results.length / pageSize)));
  const rows = results.slice((current - 1) * pageSize, current * pageSize);
  const eligible = (item) =>
    (archive ? item.codes : [item]).filter(
      (code) => matches(code) && !index[code] && !reserved.has(code),
    );
  const bulk = selection('labels-' + archive, rows.flatMap(eligible), 'label', ask);
  function reset() {
    search('');
    filter('');
    setDate('');
    setPage(1);
    fail('');
  }
  function generate(e) {
    e.preventDefault();
    if (busy) return;
    api('generate', { manual: manual.trim(), count: manual.trim() ? 1 : quantity }, (d) => {
      reset();
      type('');
      count('1');
      preview(d.generated);
      notify('Barcode PDF saved');
    });
  }
  function show(code) {
    preview([code]);
    content.current?.scrollTo(0, 0);
  }
  async function pdfFile(pdf, view = false) {
    fail('');
    try {
      const file = await request('barcodePdf', { id: pdf.id });
      if (!(file instanceof Blob)) throw new Error('Sign in again to download the PDF.');
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      if (view) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      } else
        a.download = `CAP-${pdf.created.replace(' ', '_').replaceAll(':', '-')}-IST-${pdf.codes.length}pcs-${pdf.id}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      fail(err.message);
    }
  }
  const activePdf = byCode.get(batch[0]);
  return (
    <section className="barcode-panel">
      <div className="tabs barcode-tabs" role="group" aria-label="Barcode section">
        {[false, true].map((tab) => (
          <button
            key={String(tab)}
            className={archive === tab ? 'selected' : ''}
            aria-pressed={archive === tab}
            onClick={() => {
              setArchive(tab);
              setPage(1);
              fail('');
            }}
          >
            {tab ? 'Barcode PDFs' : 'Generate barcodes'}
          </button>
        ))}
      </div>
      {!archive && (
        <>
          <p>Leave the barcode blank for automatic numbering. Each batch is saved as a PDF.</p>
          <form className="row barcode-generate" onSubmit={generate}>
            <label>
              Quantity
              <input
                name="count"
                type="number"
                min="1"
                max="100"
                required
                disabled={!!manual.trim()}
                value={manual.trim() ? 1 : quantity}
                onChange={(e) => count(e.target.value)}
              />
            </label>
            <label>
              Custom barcode (optional)
              <input
                name="manual"
                placeholder="Type or scan a barcode"
                maxLength={30}
                value={manual}
                onChange={(e) => type(e.target.value.toUpperCase())}
              />
            </label>
            <button disabled={busy}>Generate</button>
          </form>
          {batch.length > 0 && (
            <div className="row barcode-tools">
              <button className="outline" onClick={() => window.print()}>
                <Printer />
                Print
              </button>
              {activePdf && (
                <button className="outline" onClick={() => pdfFile(activePdf)}>
                  <Download />
                  Download batch PDF
                </button>
              )}
              <button className="link" onClick={() => preview([])}>
                Hide preview
              </button>
            </div>
          )}
          <div className="labels">
            {batch.map((code) => (
              <div key={code}>
                <Label code={code} />
                <button
                  className="link"
                  onClick={() => open(index[code] ? 'Product Details' : 'Add Product', code)}
                >
                  {index[code] ? 'View product' : 'Add Product'}
                  <ArrowRight />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="between list-heading" id="list-start">
        <h3>
          {archive ? 'Saved PDFs' : 'Barcodes'} ({results.length})
        </h3>
        <button className="link" onClick={reset} disabled={!query && !status && !date}>
          Clear filters
        </button>
      </div>
      <div className="barcode-filters">
        <label>
          Search barcodes
          <span>
            <Search size={16} />
            <input
              type="search"
              placeholder="Barcode, product or serial no."
              value={query}
              onChange={(e) => {
                search(e.target.value);
                setPage(1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !archive && results.length === 1) show(results[0]);
              }}
            />
          </span>
        </label>
        <label>
          Label status
          <select
            value={status}
            onChange={(e) => {
              filter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All labels</option>
            <option>Unused</option>
            <option>Used</option>
          </select>
        </label>
        <label>
          PDF date
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {archive && <p>Each time you generate barcodes, the entire batch is saved in one PDF.</p>}
      {bulk.toolbar}
      <small>Only matching unused barcodes can be deleted. Assigned labels stay in their PDFs.</small>
      {!rows.length && <p className="no-products">No matching {archive ? 'PDFs' : 'barcodes'}.</p>}
      {rows.map((item) =>
        archive ? (
          <div className="rank barcode-record" key={item.id}>
            <div>
              <b>
                {bulk.box(eligible(item), 'Select unused labels in PDF ' + item.id)}
                <FileText size={17} />
                {item.codes.length} {item.codes.length === 1 ? 'barcode' : 'barcodes'} · PDF #{item.id}
              </b>
              <small>Generated {item.created} IST</small>
              <small>
                {item.codes.length === 1 ? item.codes[0] : item.codes[0] + ' … ' + item.codes.at(-1)}
              </small>
            </div>
            <div className="row">
              <button className="link" onClick={() => pdfFile(item, true)}>
                View PDF
              </button>
              <button className="outline" onClick={() => pdfFile(item)}>
                <Download />
                Download PDF
              </button>
            </div>
          </div>
        ) : (
          <div className="rank barcode-record" key={item}>
            <div>
              <b>
                {bulk.box(eligible(item), 'Select ' + item)}
                {item}
              </b>
              <small>
                {index[item]
                  ? 'Used · ' + index[item].name
                  : reserved.has(item)
                    ? 'Reserved · Product in recycle bin'
                    : 'Unused'}
              </small>
            </div>
            <div className="row">
              <button className="link" disabled={reserved.has(item)} onClick={() => show(item)}>
                Show label
              </button>
              <button
                className="outline"
                disabled={reserved.has(item)}
                onClick={() => open(index[item] ? 'Product Details' : 'Add Product', item)}
              >
                {index[item] ? 'View product' : 'Add Product'}
              </button>
            </div>
          </div>
        ),
      )}
      <Pagination
        total={results.length}
        current={current}
        onChange={(n) => {
          setPage(n);
          document.getElementById('list-start')?.scrollIntoView();
        }}
      />
    </section>
  );
}
