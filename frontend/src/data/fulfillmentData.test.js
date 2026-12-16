import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupRouteBatches } from './fulfillmentData.js'

test('route planner groups stops by delivery date and pincode', () => {
  const batches = groupRouteBatches([
    { deliveryDate: '2026-11-03', pincode: '400001', cartons: 8, value: 1000 },
    { deliveryDate: '2026-11-03', pincode: '400001', cartons: 10, value: 2000 },
    { deliveryDate: '2026-11-04', pincode: '400001', cartons: 3, value: 500 },
  ])
  assert.equal(batches.length, 2)
  assert.equal(batches[0].cartons, 18)
  assert.equal(batches[0].orderValue, 3000)
  assert.equal(batches[0].fillPercent, 75)
  assert.equal(batches[1].cartons, 3)
})

test('route planner marks batches that exceed the illustrative truck capacity', () => {
  const [batch] = groupRouteBatches([
    { deliveryDate: '2026-11-03', pincode: '400001', cartons: 26, value: 5000 },
  ])
  assert.equal(batch.fillPercent, 100)
  assert.equal(batch.overflow, true)
})
