import ExcelJS from 'exceljs';
export async function workbook(mode, file, products, specs, save) {
  const book = new ExcelJS.Workbook();
  const attributes = [...new Set(Object.values(specs).flat())];
  const fields = ['cap', 'serial', 'name', 'category', 'condition', 'location', 'price', 'tax'];
  const headers = [
    'CAP Serial No.',
    'Product Serial No.',
    'Product Name',
    'Category',
    'Condition',
    'Location',
    'Price without tax',
    'Tax (%)',
    ...attributes,
    'Price with tax',
    'Status',
    'Received',
  ];
  if (mode === 'import') {
    await book.xlsx.load(await file.arrayBuffer());
    const sheet = book.worksheets[0],
      rows = [];
    if (!sheet || headers.some((h, i) => sheet.getRow(1).getCell(i + 1).text !== h))
      throw Error('Use the CAP product template with its original headers.');
    sheet.eachRow((row, n) => {
      if (n === 1) return;
      const read = (i) => row.getCell(i + 1).text.trim();
      if (!fields.some((_, i) => read(i))) return;
      if (read(headers.length - 2) && read(headers.length - 2) !== 'Stock on Hand')
        throw Error('Only available stock can be imported.');
      const product = { config: {} };
      fields.forEach((f, i) => (product[f] = read(i)));
      attributes.forEach((a, i) => {
        const v = read(i + fields.length);
        if (v) product.config[a] = v;
      });
      rows.push(product);
    });
    return save(rows);
  }
  const sheet = book.addWorksheet('Products', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = headers.map((header) => ({ header, width: Math.max(header.length + 5, 22) }));
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7D038C' } };
  if (mode === 'export')
    products.forEach((p) =>
      sheet.addRow([
        ...fields.map((f) => (['price', 'tax'].includes(f) ? +p[f] : p[f])),
        ...attributes.map((a) => p.config[a] || ''),
        +Number(p.price * (1 + p.tax / 100)).toFixed(2),
        p.state,
        p.received,
      ]),
    );
  else {
    sheet.getColumn(2).numFmt = '@';
    for (const [column, values] of [
      ['D', Object.keys(specs)],
      ['E', ['Fresh', 'Refurbished']],
    ])
      sheet.dataValidations.add(column + '2:' + column + '2001', {
        type: 'list',
        formulae: ['"' + values.join(',') + '"'],
        showErrorMessage: true,
      });
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
  a.download = 'CAP-products-' + mode + '.xlsx';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
