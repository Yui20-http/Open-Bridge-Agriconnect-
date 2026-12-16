function words(value) {
  return value.toLowerCase().match(/[a-z0-9]+/g) || []
}

export function parseSpokenPriceCommand(command, catalogue) {
  const match = command.match(/(?:rate|price|bhav|daam)\D{0,30}([\d,]+(?:\.\d{1,2})?)/i) ||
    command.match(/([\d,]+(?:\.\d{1,2})?)\D{0,20}(?:kar do|set|change|update)/i)
  const price = match ? Number(match[1].replace(/,/g, '')) : NaN
  if (!Number.isFinite(price) || price < 0 || price > 10000000) {
    throw new Error('Say a valid price, for example “Parle-G ka rate 1,200 kar do”.')
  }
  const spokenWords = words(command)
  const brandMatches = catalogue.filter(product => words(product.brand).every(word => spokenWords.includes(word)))
  const productMatches = brandMatches.filter(product =>
    words(product.product).some(word => spokenWords.includes(word) && !words(product.brand).includes(word)),
  )
  const matches = productMatches.length ? productMatches : brandMatches
  if (matches.length !== 1) {
    throw new Error(matches.length ? 'More than one product matches. Mention its full product name or use catalogue search.' : 'No product matched that voice command. Mention its brand and product name.')
  }
  return { product: matches[0], price }
}
