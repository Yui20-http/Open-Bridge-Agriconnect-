import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCatalogueCsv } from './catalogueCsv.js'

test('parses a catalogue CSV, trims fields, and defaults the unit', () => {
  const products = parseCatalogueCsv('\uFEFFbrand,product,pack,stock,price\nParle,Parle-G Gold,"1 kg, 10 packets",100,420.5\n')

  assert.deepEqual(products, [{
    brand: 'Parle',
    product: 'Parle-G Gold',
    pack: '1 kg, 10 packets',
    unit: 'carton',
    stock: 100,
    price: 420.5,
    unitsPerCase: 1,
    category: 'Uncategorized',
    barcode: '',
    hsn: '',
    stockStatus: 'in_stock',
  }])
})

test('rejects missing columns, invalid boundaries, and duplicate products', () => {
  assert.throws(() => parseCatalogueCsv('brand,product,pack,stock\nParle,Biscuit,1 kg,10'), /Missing required CSV columns: price/)
  assert.throws(() => parseCatalogueCsv('brand,product,pack,stock,price\nParle,Biscuit,1 kg,1000001,10'), /Stock must be a whole number/)
  assert.throws(() => parseCatalogueCsv('brand,product,pack,stock,price\nParle,Biscuit,1 kg,10,10000001'), /Price must be between/)
  assert.throws(() => parseCatalogueCsv('brand,product,pack,stock,price\nParle,Biscuit,1 kg,10,20\nparle,biscuit,1 kg,20,25'), /Duplicate product/)
})
