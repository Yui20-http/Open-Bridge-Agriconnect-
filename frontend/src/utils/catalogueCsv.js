function parseCsvRows(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        quoted = false
      } else {
        field += character
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true
    } else if (character === ',') {
      row.push(field.trim())
      field = ''
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      row.push(field.trim())
      field = ''
      if (row.some(value => value !== '')) rows.push(row)
      row = []
    } else {
      field += character
    }
  }

  if (quoted) throw new Error('The CSV has an unclosed quoted field.')
  row.push(field.trim())
  if (row.some(value => value !== '')) rows.push(row)
  return rows
}

export function parseCatalogueCsv(text) {
  const report = parseCatalogueCsvReport(text)
  if (report.errors.length) throw new Error(`Row ${report.errors[0].row}: ${report.errors[0].message}`)
  if (!report.products.length) throw new Error('The CSV does not contain any product rows.')
  return report.products
}

export function parseCatalogueCsvReport(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('The selected CSV file is empty.')
  const rows = parseCsvRows(text.replace(/^\uFEFF/, ''))
  return validateCatalogueRows(rows[0], rows.slice(1))
}

export function validateCatalogueRows(headerRow, dataRows) {
  if (!headerRow?.length) throw new Error('Add a CSV header row before uploading products.')

  const headers = headerRow.map(header => String(header ?? '').trim().toLowerCase())
  const requiredHeaders = ['brand', 'product', 'pack', 'stock', 'price']
  const missingHeaders = requiredHeaders.filter(header => !headers.includes(header))
  if (missingHeaders.length) throw new Error(`Missing required CSV columns: ${missingHeaders.join(', ')}.`)
  if (new Set(headers).size !== headers.length) throw new Error('The CSV contains duplicate column names.')
  if (dataRows.length > 250) throw new Error('Upload up to 250 products in one file.')
  if (!dataRows.length) throw new Error('The CSV does not contain any product rows.')

  const seenProducts = new Set()
  const products = []
  const errors = []
  dataRows.forEach((values, index) => {
    const rowNumber = index + 2
    try {
      if (values.length !== headers.length) throw new Error(`Row has ${values.length} fields; expected ${headers.length}.`)
      const row = Object.fromEntries(headers.map((header, column) => [header, String(values[column] ?? '').trim()]))
      if (!row.stock || !row.price) throw new Error('Stock quantity and price are required.')
      const stock = Number(row.stock)
      const price = Number(row.price)
      if (!row.brand || !row.product || !row.pack) throw new Error('Brand, product name, and pack size are required.')
      if (row.brand.length > 100 || row.product.length > 160 || row.pack.length > 120 || (row.unit?.length || 0) > 32) {
        throw new Error('Product details exceed the supported field lengths.')
      }
      if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) throw new Error('Stock must be a whole number between 0 and 1,000,000.')
      if (!Number.isFinite(price) || price < 0 || price > 10000000) throw new Error('Price must be between Rs 0 and Rs 1,00,00,000.')
      const unitsValue = row['units per case'] || row.unitspercase
      const unitsPerCase = unitsValue ? Number(unitsValue) : 1
      if (!Number.isInteger(unitsPerCase) || unitsPerCase < 1 || unitsPerCase > 1000000) throw new Error('Units per case must be a positive whole number.')
      const stockStatusValue = row['stock status'] || row.stockstatus
      const stockStatusAliases = { 'in stock': 'in_stock', low: 'low_stock', 'low stock': 'low_stock', 'out of stock': 'out_of_stock', out: 'out_of_stock' }
      const stockStatus = stockStatusAliases[stockStatusValue?.toLowerCase()] || stockStatusValue
      if (stockStatus && !['in_stock', 'low_stock', 'out_of_stock'].includes(stockStatus)) throw new Error('Stock status must be in_stock, low_stock, or out_of_stock.')
      const product = {
        brand: row.brand,
        product: row.product,
        pack: row.pack,
        unit: row.unit || 'carton',
        stock,
        price,
        unitsPerCase,
        category: row.category || 'Uncategorized',
        barcode: row.barcode || '',
        hsn: row.hsn || row['hsn code'] || '',
        stockStatus: stockStatus || (stock === 0 ? 'out_of_stock' : stock < 35 ? 'low_stock' : 'in_stock'),
      }
      const uniqueKey = `${product.brand}|${product.product}|${product.pack}`.toLowerCase()
      if (seenProducts.has(uniqueKey)) throw new Error('Duplicate product in this file.')
      seenProducts.add(uniqueKey)
      products.push(product)
    } catch (error) {
      errors.push({ row: rowNumber, message: error.message })
    }
  })

  if (!products.length && !errors.length) throw new Error('The file does not contain product rows.')
  return { products, errors, totalRows: dataRows.length }
}
