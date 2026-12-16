export function groupRouteBatches(stops, truckCapacity = 24) {
  const groups = new Map()
  for (const stop of stops) {
    const key = `${stop.deliveryDate}|${stop.pincode}`
    const batch = groups.get(key) || {
      id: key,
      deliveryDate: stop.deliveryDate,
      pincode: stop.pincode,
      stops: [],
      cartons: 0,
      orderValue: 0,
    }
    batch.stops.push(stop)
    batch.cartons += stop.cartons
    batch.orderValue += stop.value
    groups.set(key, batch)
  }
  return [...groups.values()].map(batch => ({
    ...batch,
    fillPercent: Math.min(100, Math.round(batch.cartons / truckCapacity * 100)),
    overflow: batch.cartons > truckCapacity,
  }))
}
