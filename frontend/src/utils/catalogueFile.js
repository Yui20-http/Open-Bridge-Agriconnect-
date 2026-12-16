import { parseCatalogueCsvReport, validateCatalogueRows } from './catalogueCsv.js'

function rowsFromPdfText(textContent) {
  const grouped = new Map()
  for (const item of textContent.items) {
    if (!item.str?.trim()) continue
    const y = Math.round(item.transform[5] / 2) * 2
    const line = grouped.get(y) || []
    line.push({ x: item.transform[4], text: item.str.trim() })
    grouped.set(y, line)
  }
  return [...grouped.entries()]
    .sort(([left], [right]) => right - left)
    .map(([, line]) => line.sort((left, right) => left.x - right.x).map(item => item.text))
}

function normalizePdfRows(lines) {
  return lines.map(line => {
    if (line.length > 1) return line
    return line[0].split(/\t+|\s{2,}/).map(value => value.trim()).filter(Boolean)
  }).filter(line => line.some(Boolean))
}

export async function parseCatalogueFile(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (extension === 'csv') {
    const text = await file.text()
    return parseCatalogueCsvReport(text)
  }
  if (extension === 'xlsx') {
    const { readSheet } = await import('read-excel-file/browser')
    const rows = await readSheet(file)
    const [header, ...data] = rows
    return validateCatalogueRows(header, data)
  }
  if (extension === 'pdf') {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
    const document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    if (document.numPages > 10) throw new Error('Import a PDF with no more than 10 pages.')
    const lines = []
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      lines.push(...normalizePdfRows(rowsFromPdfText(await page.getTextContent())))
    }
    if (!lines.length) throw new Error('No selectable text was found. For scanned or handwritten cards, use Photo-to-price-list.')
    const [header, ...data] = lines
    return validateCatalogueRows(header, data)
  }
  throw new Error('Choose a CSV, Excel (.xlsx), or text-based PDF file.')
}
