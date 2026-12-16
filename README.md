# OrderBridge AI

A MERN foundation for a Mumbai-first retailer procurement assistant. The project is split into separate frontend and backend workspaces. Buyer and supplier workspaces start with empty orders, quotes, and catalogues; only the landing-page walkthrough uses illustrative examples. Optional AI parsing and supplier messaging integrations are server-side.

## Project layout

```text
OrderBridge/
├── frontend/                 # React + Vite + Tailwind app
│   ├── .env.example           # Public frontend API URL template
│   ├── public/offline-catalogue.js # Read-only catalogue cache service worker
│   └── src/
│       ├── api/client.js      # Fetch client for backend REST endpoints
│       ├── auth/               # Separate buyer/supplier demo sign-in
│       ├── i18n/               # Workspace navigation language selector
│       ├── components/         # Shared UI and ThreeUI procurement showcase
│       ├── assets/             # OrderBridge-specific animated hero scene
│       ├── data/mockData.js   # Supplier identities and illustrative marketing content
│       ├── utils/catalogueCsv.js # Validated supplier stock CSV parsing
│       └── pages/Platform.jsx # Exports, locations, offline catalogue, audit, ERP setup
├── backend/                  # Express + MongoDB API
│   ├── .env.example           # Server-only optional integration settings
│   ├── src/
│   │   ├── config/            # MongoDB connection
│   │   ├── middleware/
│   │   ├── models/            # Mongoose schemas
│   │   ├── routes/            # REST API
│   │   ├── services/demoState.js # Volatile two-account prototype state
│   │   ├── utils/
│   │   ├── app.js
│   │   ├── index.js
├── package.json              # npm workspaces and root commands
└── README.md
```

The landing-page hero uses an isolated, OrderBridge-specific procurement scene. Its
warm paper, bronze, serif styling, and layered motion adapt the provided ThreeUI
reference without showing its unrelated bookstore content. Scene animation respects
the browser's reduced-motion preference.

## Run locally

### Demo sign-in

The public landing page links to separate buyer and supplier workspaces. Use the sample credentials below:

| Workspace | Demo ID | Password |
|---|---|---|
| Buyer / retailer | `buyer@orderbridge.demo` | `Buyer@123` |
| Supplier / wholesaler | `supplier@orderbridge.demo` | `Supplier@123` |

This is a front-end demo gate only. It stores the selected role for the current browser tab and does not provide real authentication, password security, or access control. Do not use real credentials or data.

### Windows PowerShell

PowerShell may block the `npm.ps1` shim because of its execution policy. Use `npm.cmd` instead; it runs the same npm CLI without changing that policy:

```powershell
npm.cmd install
npm.cmd run dev
```

The prototype does not seed business data into MongoDB.

### macOS, Linux, or Command Prompt

Use the regular `npm` commands below.

1. Install all workspace dependencies from the project root:

   ```bash
   npm install
   ```

2. The frontend API base URL is configured in `frontend/.env` as `VITE_API_URL`; `frontend/.env.example` is the shareable template. It defaults to the local API at `http://localhost:4000/api`. For a hosted backend, change this URL and restart Vite. This value is public to the browser: never put credentials or private keys in a frontend `.env`.
3. Configure server-only settings in `backend/.env` (ignored by Git); copy the variable names from `backend/.env.example`. MongoDB, OpenAI, and WhatsApp values are optional and only needed for those integrations. Leave them blank to run the in-memory prototype.
4. Start both frontend and backend together:

   ```bash
   npm run dev
   ```

   The frontend runs at `http://127.0.0.1:5173`; the API runs at `http://localhost:4000`. Vite proxies `/api` requests to the backend.

Useful root commands:

```bash
npm run build       # Build the frontend
npm test            # Run backend API smoke tests
npm run server      # Start only the backend
```

On Windows PowerShell, use `npm.cmd run build`, `npm.cmd test`, and `npm.cmd run server` for these commands.

The API health check is available at `/api/health`. Data endpoints return a clear `503` until MongoDB is configured and connected. `/app/settings` can check the API and database connection.

## Shared two-account demo

Open `/app` as the retailer and `/supplier` as the wholesaler in two tabs. Create an order and add supplier stock yourself; only the landing-page walkthrough contains illustrative example data. The prototype shares purchase orders you create across both workspaces:

Watch the captioned, interactive walkthrough on the landing page at **Watch the 1-minute video**. Choose the retailer or supplier journey, then play, pause, or step through the demo scenes. The supplier workspace also links to the video. It is an animated prototype walkthrough, not a recorded or narrated video.

1. Create a draft from **New order**; the retailer's reviewed lines and chosen suppliers are shared with the supplier inbox.
2. In the supplier workspace, choose a supplier account, edit its quote, and send it.
3. In the retailer comparison, refresh or wait a few seconds to see supplier quotes.
4. Select a confirmed quote, approve it with the explicit checkbox, and view the order timeline.
5. In the supplier's **Orders & fulfilment** tab, confirm and pack the order, use the interactive pick list, upload the GST invoice, and mark it dispatched. Invoice files up to 512 KB and compressed delivery photos are held in volatile backend memory; no files are stored durably.
6. To report a shortage, propose an alternative and wait for the retailer to approve or decline it from the retailer dashboard. A substitute never replaces an order line without approval.
7. Record delivery using a photo or recipient signature, then let the retailer confirm receipt from the dashboard. The route planner batches all eligible supplier orders by pincode and delivery date and estimates truck fill; it does not book transport or arrange delivery.
8. After delivery, the retailer can report short, damaged, wrong, quality, invoice, or delivery issues. Photo evidence is required for shortage, damage, and wrong-item claims. Suppliers can review, accept, offer a credit note, or reject with a reason; the retailer can accept or decline a credit offer. Invoice line descriptions, quantities, and prices are compared with the accepted order and dispatched quantities, and are recalculated when an approved substitute or dispatch quantity changes. Invoice files are stored only in volatile demo memory and are not OCR-parsed.
9. Notifications, supplier contact edits, and catalogue stock/price changes are shared between the tabs.
10. Use **Reset demo** in either account to replay the flow from the starting state.
11. In the supplier's **Market & growth** tab, view the latest reported AGMARKNET mandi rates by commodity and Maharashtra district, plus the retailer relationship dashboard, stock alerts, and shared khata ledger. Mandi rates are shown in rupees per quintal with their arrival date; they may be delayed and never change your catalogue prices. Customer order totals and outstanding balances appear only when real workflow data is linked; reliability and reorder suggestions are not fabricated. WhatsApp scheme links open one selected retailer's prefilled message for you to review and send. Referral links connect retailers to a supplier, but free-month rewards, cross-supplier lead discovery, and automatic broadcasts are not active in this prototype. After approval, enter verified payment amounts, a due date, an optional retailer credit limit, and supplier UPI ID; the retailer sees the resulting payment details on the buyer dashboard. Export the ledger as a spreadsheet CSV for an accountant or to prepare a Tally import. Reminder records are rate-limited to one per 24 hours, but no WhatsApp/SMS is sent. UPI transfers happen directly between retailer and supplier; OrderBridge does not process or confirm them.
12. Open **Platform** in the retailer sidebar or supplier tabs to export the current purchase record, catalogue, or audit trail as formula-safe CSV; configure a basic Tally purchase-voucher XML export; create branches and warehouses; select a location on a new demo RFQ; inspect price/order changes; and refresh a read-only offline catalogue snapshot.

The demo API does not require MongoDB and does not persist data: its sample state resets whenever the backend process restarts. It is not authentication-protected and must remain a local prototype. The retailer's sample draft and mock quote-comparison flow remain available.

### Retailer onboarding prototype

Open **Get started** from the retailer sign-in page, or follow a supplier QR/invite link, to set up a shop profile with address, six-digit pincode, optional GSTIN/photo, and product categories. The phone step displays the fixed demo code `123456` on screen after a valid Indian mobile number is entered; it never sends an SMS and does not verify a real identity. The browser resizes an optional shop photo before sending it to the API. A retailer can import existing wholesalers by phone, but only supplier accounts with a matching configured business phone are connected; unknown numbers are reported rather than silently added. Invite links connect to the named supplier directly.

The onboarding screens are available in English, Hindi, Marathi, and Hinglish. The locale selector translates this flow and workspace navigation, not every screen in the application. Retailer profile, phone, supplier associations, and photo are held in shared volatile demo memory and reset when the backend restarts. The prototype has no real user accounts, OTP service, access controls, or private-data isolation; use invented test details only.

### Supplier onboarding prototype

Open **Get started** from `/supplier` to try the supplier setup checklist: business profile and photos, GSTIN format feedback, service pincodes/delivery days/cut-off, catalogue readiness, retailer phone imports, team roles, and the first quote. The locally generated QR and WhatsApp share link open retailer onboarding at `/connect/:supplierSlug`; no app install is required. Staff, retailer numbers, profile details, and photos are demo data stored in backend memory and reset on restart.

GSTIN is checked for format only, not verified with a government service. WhatsApp sharing opens a prefilled message but does not send it. Phone imports do not send invitations. Staff roles are a roster preview only—there are no accounts or permissions. Do not enter real customer contact information into this prototype.

### Supplier catalogue and price list

The supplier **Price list tools** tab supports photo-to-price-list drafts (requires `OPENAI_API_KEY`), plus CSV, `.xlsx`, and text-based PDF imports. Imports are previewed before saving, and invalid rows are reported while valid rows remain importable. Scanned PDFs should be photographed instead. Photo extraction does not guess unreadable values; review every field before importing. New photo-derived products start out of stock until stock is explicitly entered.

The CSV columns `brand`, `product`, `pack`, `stock`, and `price` are required. Optional columns are `unit`, `unitsPerCase`, `category`, `barcode`, `hsn`, and `stockStatus`:

```csv
brand,product,pack,unit,unitsPerCase,category,barcode,hsn,stock,stockStatus,price
```

Bulk price updates can target all products, one brand, or one category, and can be scheduled for an effective date. Voice price updates use browser speech recognition when available, with a typed command fallback. Price history is shown per product. The scheme builder supports buy-X-get-Y and dated percentage-offer demos for selected products. Stock status can be changed per product; marking an out-of-stock item in stock requires entering a quantity first.

Photo extraction sends the chosen image to OpenAI through the backend; the image is not persisted by the demo API, but the provider receives it for processing. CSV/Excel/PDF parsing happens in the browser. All catalogue, price history, scheduled changes, and schemes are shared demo data across supplier accounts, held only in backend memory, and restored by **Reset demo** or a backend restart. The prototype does not connect to a warehouse, verify tax codes, apply schemes to orders, or manage real supplier-specific inventory.

### Supplier pricing control prototype

The supplier **Pricing & terms** tab configures A/B/C retailer tiers, tier price adjustments and visible products, scheme assignments, retailer-specific payment terms and minimum order values, per-product minimum quantities, and free-above, flat, or pincode freight rules. A tier's displayed price is a preview calculated from the supplier catalogue price; saving pricing controls never changes that base catalogue price. Private pricing settings are omitted from the retailer-facing demo bootstrap and quote responses.

### Daily mandi prices and retailer relationships

The supplier **Market & growth** tab reads market arrivals from the AGMARKNET resource published on data.gov.in through `GET /api/market/mandi`. Configure `AGMARKNET_API_KEY` on the backend to enable the data source; the key is never sent to the browser. Results are filtered to Maharashtra, optionally by commodity and district, and shown with the latest reported arrival date and minimum, modal, and maximum rates per quintal. Market reporting can lag; this is a reference only and does not modify supplier catalogue pricing. If the key is missing or the provider is unavailable, the UI shows the API error instead of invented prices.

The retailer relationship list shows imported contacts and only the order/payment information that can be linked to a retailer. It does not invent reliability scores, repeat-order signals, or market-wide leads when there is not enough history. WhatsApp scheme links are individual, prefilled drafts: the supplier must have consent, choose each recipient, and manually send the message. Supplier connection links do not grant the advertised free-month rewards; subscriptions and referral-credit accounting are not implemented.

### Follow-up automation prototype

Buyer **Settings** includes configurable reminders for unanswered quote requests, stock confirmation after approval, overdue dispatch, and retailer reorder drafts. The defaults use 21:00–08:00 India-time quiet hours and a cap of three automated reminders per day. Reorder reminders stay as editable drafts until explicitly approved. This prototype records approvals and in-app reminders only; it does not send WhatsApp/SMS or run a persistent background scheduler. Follow-up preferences and records live in backend memory and reset when the backend restarts.

These settings are demo configuration only: the app has no authentication or production access-control enforcement, and the settings live in backend memory. Do not enter confidential rates or real retailer data. Connect authenticated supplier/retailer identities and enforce the pricing policy in the production API before using these rules to share live prices or terms.

### Supplier RFQ response prototype

The supplier inbox now pre-fills requested lines from the catalogue, including unit prices, MOQ, stock status, available quantity, delivery dates, tier terms, and applicable flat/free-above freight. Suppliers can review and send a quote, revise a sent quote, reject an RFQ with a reason, extend the RFQ/quote expiry by 24 hours, or respond to a retailer counter-offer. Counter responses can accept, revise, decline, or use the supplier's saved per-product floor prices. The retailer can send counter prices from the quote-comparison cards; supplier replies are not order approvals.

Auto-quote rules are configurable by trusted connected retailer and standard catalogue products. Approval is required by default, so matching requests remain prefilled drafts in the supplier inbox until reviewed. Suppliers may explicitly disable that approval gate; eligible rules can then send a quote automatically, but cannot approve an order. New RFQs create in-app supplier alerts shown by the demo notification bell. WhatsApp, SMS, and web-push notifications are not connected in this prototype and no external alerts are sent. Quote expiry and negotiation state are in-memory demo data.

## Phase 2 integrations

The order composer can use OpenAI to prepare an editable draft. The API key stays on the backend; add it to `backend/.env` (never the frontend):

```env
OPENAI_API_KEY=your-server-side-key
OPENAI_MODEL=gpt-4o-mini
```

Without a key, AI parsing reports that it is unavailable; **Use sample draft instead** remains available for the demo. Browser voice dictation uses the Web Speech API when supported by the browser and its permissions. Audio is not uploaded to the backend.

The retailer **Messages** workspace stores in-app messages in MongoDB. WhatsApp Cloud API sending is optional and requires Meta Business setup, a verified sender, supplier WhatsApp numbers, and explicit per-message retailer consent:

```env
WHATSAPP_ACCESS_TOKEN=your-server-side-token
WHATSAPP_PHONE_NUMBER_ID=your-business-phone-number-id
WHATSAPP_API_VERSION=v22.0
WHATSAPP_APP_SECRET=your-meta-app-secret
WHATSAPP_VERIFY_TOKEN=your-webhook-verification-token
```

Configure Meta's webhook callback to `https://<your-api-host>/api/integrations/whatsapp` for verification and inbound supplier text messages. Use HTTPS and follow Meta's messaging templates, opt-in, and conversation-window policies. The status endpoints `/api/integrations/ai/status` and `/api/integrations/whatsapp/status` report configuration readiness without returning credentials.

Supplier calling is a device dialer link (`tel:`) only when a real contact number is stored on that supplier record. No phone numbers are invented or seeded. In-app/WebRTC calling and WhatsApp voice calling are not implemented. Creating an RFQ stores it in MongoDB; automatic supplier notifications and production quote/approval screen wiring still need to be added.

## Demo flow

1. Choose **Try the demo** on the landing page.
2. Create a draft from the sample Hinglish message.
3. Review line items, choose existing suppliers, and send the mock RFQ.
4. Open the comparison for the new order; its route is `/app/rfq/<order-id>`.
5. Explicitly approve the selected quote.
6. Visit `/supplier` to explore the supplier quote inbox.

## Backend API foundation

The API includes Mongoose models for suppliers, products, RFQs, quote responses, and explicit retailer approvals. Available endpoints include:

- `GET /api/health`
- `GET /api/suppliers`, `GET /api/products`
- `GET /api/rfqs`, `POST /api/rfqs`, `GET /api/rfqs/:rfqId`
- `GET /api/rfqs/:rfqId/quotes`, `POST /api/rfqs/:rfqId/quotes`
- `POST /api/rfqs/:rfqId/approval`

For the browser-to-browser prototype only, `/api/demo/*` exposes volatile shared RFQ, quote, notification, catalogue, supplier-profile, staff-roster, retailer-import, contact, invoice-metadata, shortage/substitution, and order-fulfilment operations without requiring Atlas. Supplier setup uses `PATCH /api/demo/suppliers/:supplierSlug/profile`, `POST|DELETE /api/demo/suppliers/:supplierSlug/staff`, and `POST /api/demo/suppliers/:supplierSlug/retailers/import`.

Use `frontend/src/api/client.js` when wiring screens to the API, and add loading, empty, and error states as each screen migrates off demo data.

Phase 2 endpoints include:

- `POST /api/integrations/ai/parse-order` (requires MongoDB and `OPENAI_API_KEY`)
- `GET /api/integrations/ai/status`
- `GET /api/integrations/whatsapp/status`
- `GET /api/market/mandi` (requires backend `AGMARKNET_API_KEY`)
- `GET|POST /api/chat/:supplierSlug/messages`
- `GET|POST /api/integrations/whatsapp` (Meta webhook)
- `GET /api/integrations/erp/status`
- `POST /api/integrations/erp/rfqs/:rfqId/quotes` (HMAC-signed supplier ERP quote webhook)
- `GET /api/demo/audit`, `GET /api/demo/catalogue/offline`
- `POST /api/demo/branches`, `POST /api/demo/branches/:branchId/warehouses`

### Platform features (prototype)

The **Platform** page has Excel-compatible CSV exports for the active approved order, supplier catalogue, khata, and audit events. The Tally export creates a summary Purchase voucher XML for the active approved order; enter the exact supplier-party and purchase-ledger names first. It does not map GST ledgers or item masters, and you must review the voucher and tax treatment in Tally before import.

Supplier ERP quote webhooks use `ERP_WEBHOOK_SECRET` in the backend environment. Sign the exact raw JSON request body with HMAC-SHA256 and send `x-orderbridge-signature: sha256=<hex-digest>` to `/api/integrations/erp/rfqs/:rfqId/quotes`. The request must identify the supplier and include quote line details matching the RFQ. The endpoint requires MongoDB, and only a supplier already selected for that RFQ can quote. Never put this signing secret in `frontend/.env` or browser code.

Branches and warehouses are configurable in demo memory and can be associated with new demo RFQs. They are not yet inventory, pricing, permissions, or fulfillment boundaries. The retailer navigation supports English, Hindi, Marathi, and Hinglish labels; the rest of the workflow screens remain English. Voice input offers English/Hindi/Marathi recognition where supported, with Hinglish using Hindi recognition.

Offline catalogue viewing uses a service worker to cache the app shell/assets and the `GET /api/demo/catalogue/offline` response in the browser Cache API. Refresh the catalogue while online before trying offline. This is a read-only product snapshot; other API responses, orders, and contacts are not cached. In deployments where `VITE_API_URL` points to a different origin, the same-origin worker cannot cache that remote API response without additional deployment configuration.

The audit feed tracks key demo order lifecycle, quote, invoice, dispute, branch, and catalogue price events (maximum 500 newest entries). It is held in backend memory and resets with **Reset demo** or a server restart. It is not tamper-proof, complete production accounting, or a compliance audit log.

## Safety and production readiness

This is a development foundation, not a production-ready service. The buyer/supplier login is a client-side demo gate only; backend authentication, role-based authorization, and ownership checks are not implemented. Do not expose it to real retailer or supplier data until those controls, durable/tamper-resistant audit logs, and a security review are complete. OrderBridge does not process or hold payments: UPI payment links open the supplier's configured UPI account directly, while the shared khata only records supplier-entered payment amounts. Reminder actions only add a rate-limited demo record and do not send messages. Credit limits and sample ledger rows are illustrative. Exports contain entered prototype data and are not accounting records, tax advice, or credit decisions. Branch and warehouse records do not scope stock. Offline catalogue cache is device-local and read-only. OrderBridge does not manage inventory, upload/store invoice or proof files, book transport, or arrange delivery. The route planner uses fictional stops for demonstration only.
