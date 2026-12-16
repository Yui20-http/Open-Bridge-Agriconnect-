import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSpokenPriceCommand } from './catalogueCommands.js'

const products = [
  { id: 'parle-g', brand: 'Parle', product: 'Parle-G Gold' },
  { id: 'parle-marie', brand: 'Parle', product: 'Marie biscuits' },
]

test('parses a Hinglish voice command and resolves a unique product', () => {
  const result = parseSpokenPriceCommand('Parle G ka rate 1,200 kar do', products)
  assert.equal(result.product.id, 'parle-g')
  assert.equal(result.price, 1200)
})

test('rejects ambiguous products and invalid prices', () => {
  assert.throws(() => parseSpokenPriceCommand('Parle ka rate 1200 kar do', products), /More than one product/)
  assert.throws(() => parseSpokenPriceCommand('Parle G ka rate ten kar do', products), /valid price/)
})
