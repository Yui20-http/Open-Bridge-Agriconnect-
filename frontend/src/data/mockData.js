export const suppliers = [
  { id: 'sharma', name: 'Sharma Traders', location: 'Masjid Bunder', initials: 'ST', color: 'blue' },
  { id: 'kalbadevi', name: 'Kalbadevi Wholesale Mart', location: 'Kalbadevi', initials: 'KW', color: 'purple' },
  { id: 'bhandup', name: 'Bhandup Distributors', location: 'Bhandup', initials: 'BD', color: 'green' },
]

export const quoteData = [
  {
    id: 'sharma', supplier: suppliers[0], confirmed: true, quoteTime: 'Today, 10:42 am', delivery: 'Tomorrow, 1 Nov', days: 1,
    itemTotal: 23400, freight: 250, gst: 4212, discount: 400, total: 27462, terms: '7 days credit', valid: '2 Nov',
    prices: [420, 1080, 690], moq: ['1 carton', '1 carton', '12 packets'],
  },
  {
    id: 'kalbadevi', supplier: suppliers[1], confirmed: true, quoteTime: 'Today, 10:38 am', delivery: 'Mon, 3 Nov', days: 3,
    itemTotal: 22800, freight: 0, gst: 4104, discount: 150, total: 26754, terms: 'Payment on delivery', valid: '1 Nov',
    prices: [405, 1050, 675], moq: ['2 cartons', '1 carton', '1 carton'],
  },
  {
    id: 'bhandup', supplier: suppliers[2], confirmed: false, quoteTime: 'Requested today, 10:35 am', delivery: 'Tue, 4 Nov', days: 4,
    itemTotal: 23000, freight: 350, gst: 4140, discount: 0, total: 27490, terms: 'Payment on delivery', valid: 'Awaiting quote',
    prices: [410, 1060, 680], moq: ['1 carton', '1 carton', '1 carton'],
  },
]

export const formatINR = (amount) => `Rs ${Number(amount).toLocaleString('en-IN')}`
