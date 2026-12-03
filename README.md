# n8n-nodes-dipty-courier

**Dipty Courier** is an n8n community node for Bangladeshi courier services. This version
supports **Pathao Courier**. With it you can:

- create orders one at a time or in bulk
- check an order's status
- calculate the delivery price
- create and list pickup stores
- list cities, zones and areas

> **Unofficial. Not affiliated with Pathao.**
> "Pathao" is a trademark of its owner. This package is an independent integration built on
> Pathao's public Merchant API.

> Endpoints and field limits checked against Pathao's official Merchant API documentation
> (December 2026). Tested in Sandbox; Live environment testing pending.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/)
workflow automation platform.

- [Installation](#installation)
- [Credentials](#credentials)
- [Operations](#operations)
- [Behaviour details](#behaviour-details)
- [Limitations](#limitations)
- [Compatibility](#compatibility)
- [Development](#development)
- [Version history](#version-history)
- [License](#license)

## Installation

**From the n8n UI (recommended):**

1. Open **Settings → Community Nodes**.
2. Select **Install a community node**.
3. Enter `n8n-nodes-dipty-courier`, accept the risk notice and select **Install**.

**With npm (self-hosted n8n):**

```bash
cd ~/.n8n/nodes
npm install n8n-nodes-dipty-courier
```

Restart n8n after installing. See the
[community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

Create a **Dipty Courier Pathao API** credential.

1. Log in to the Pathao merchant panel at [merchant.pathao.com](https://merchant.pathao.com).
2. Open **Developer API**.
3. Select **Generate Credentials** to get your **Client ID** and **Client Secret**.
4. In n8n, create a new **Dipty Courier Pathao API** credential and fill in the fields below.

| Field | Description |
|---|---|
| Environment | `Sandbox` (`courier-api-sandbox.pathao.com`) for testing, or `Live` (`api-hermes.pathao.com`) for real orders |
| Client ID | From the Developer API page |
| Client Secret | From the Developer API page |
| Username (Email) | The email you use to log in to the merchant panel |
| Password | The password you use to log in to the merchant panel |

**Testing on Sandbox:** Pathao publishes sandbox test credentials in its developer documentation.
To use them, set Environment to `Sandbox` and enter those test values. This package ships no
credentials.

**Tokens:** the credential asks Pathao for an access token automatically and stores it,
encrypted, together with the refresh token. When Pathao answers `401`, the node does the
following, then retries the request:

1. Asks for a new token with `grant_type=refresh_token`.
2. If that fails, logs in again with `grant_type=password`.

## Operations

| Resource | Operation | Inputs | Output |
|---|---|---|---|
| Order | Create | Store, recipient name, phone and address, delivery type, item type, quantity, weight, amount to collect. Optional: city / zone / area, merchant order ID, secondary phone, item description, special instruction. | One item per order, with Pathao's order data (for example `consignment_id`, `merchant_order_id`, `order_status`, `delivery_fee`) |
| Order | Bulk Create | Same fields as Create, one order per input item, plus **Batch Size** (orders per request, default 50) | One item per batch: `accepted`, `orderCount`, `message`, `note`, `firstInputItem`, `lastInputItem` and Pathao's raw `response` |
| Order | Get Status | Consignment ID | Pathao's order info (for example `consignment_id`, `order_status`) |
| Order | Calculate Price | Store, delivery type, item type, weight, city and zone (all required) | Pathao's price plan (for example `price`, `final_price`, `cod_percentage`) |
| Store | Create | Store name, contact name, contact number, store address, city, zone and area. Optional: secondary contact, OTP number. | Pathao's response, plus a `note` that store approval usually takes about 1 hour |
| Store | List | Return All / Limit | One item per store |
| Location | List Cities | Return All / Limit | One item per city (`city_id`, `city_name`) |
| Location | List Zones | City, Return All / Limit | One item per zone (`zone_id`, `zone_name`) |
| Location | List Areas | City, zone, Return All / Limit | One item per area (`area_id`, `area_name`) |

Store, City, Zone and Area are **dropdowns loaded live from Pathao**. Zone depends on City,
and Area depends on Zone. You can also pass IDs with an expression.

## Behaviour details

### Auto-Detect From Address

City, Zone and Area are optional on **Order Create** and **Bulk Create**. Each dropdown starts
with **Auto-Detect From Address**, which has an empty value. When a field is left on this
option, the key is **left out of the request entirely** (it is never sent as `null`), and
Pathao works out the location from the recipient address. On Calculate Price, Store Create
and the Location operations these fields are required, so this option is not offered there.

### Phone number normaliser

Every phone number is normalised before it is sent: recipient, secondary, store contact and
OTP numbers. Each of these becomes `01712345678`:
`+8801712345678`, `8801712345678`, `008801712345678`, `+880 1712-345 678`, `1712345678` and
`০১৭১২৩৪৫৬৭৮` (Bengali digits).

A number that is not a valid Bangladeshi mobile number (`01[3-9]` followed by 8 digits,
11 digits in total) is rejected before anything is sent.

### Validation limits

These limits are checked before any request is sent. When one fails, the node raises an error
that names the field and the input item.

| Field | Rule |
|---|---|
| Recipient name | 3–100 characters |
| Recipient phone | 11 digits after normalising |
| Recipient address | 10–220 characters |
| Item weight | 0.5–10 kg |
| Item quantity | Whole number, 1 or more |
| Amount to collect | Whole number of Taka, 0 or more |
| Store name / contact name | 3–50 characters |
| Store address | 15–120 characters |

### Bulk Create

Pathao accepts a bulk request with HTTP `202` and processes it **asynchronously**, so it
returns **no consignment IDs**. To find the consignment IDs, check the merchant panel or use
Get Status later. Every order in a batch is validated before the batch is sent. If one order
is invalid, the error names the order and its batch.

### Timeouts and retries

Each request times out after 30 seconds and fails with
`Pathao did not respond in time ..., please try again.`

Network errors are retried once:

- **Reads** are retried on any network error.
- **Writes** (order and store creation) are retried only when the request never reached Pathao.
  This means a retry can never create a duplicate order.

### Errors

Errors are written in plain language. Field errors returned by Pathao are listed one by one.
Turn on **Continue On Fail** to get errors as output items instead of stopping the workflow.

## Limitations

- **Cancelling an order** is not available in the Pathao Merchant API. Cancel orders in the
  Pathao merchant panel.
- Webhooks (status updates pushed by Pathao) are not supported yet. A trigger node is planned.

## Compatibility

- Built with the official `@n8n/node-cli` (n8n Nodes API version 1, strict mode).
- No runtime dependencies.
- Tested with n8n 3.4.3 (self-hosted, Docker) against the Pathao Sandbox.
- The refresh-token grant has not been exercised yet (it needs an expired token); the
  password grant fallback has.

## Development

```bash
npm install
npm run lint
npm run build
npm run dev       # n8n with this node on http://localhost:5678 (needs Docker or Podman)
npm run dev:win   # Windows: same, on http://localhost:5679
```

`dev:win` works around an `@n8n/node-cli` Windows issue where `n8n-node dev` fails with
`Cannot find module ...\node_modules\npm\bin\npm-cli.js`. It uses the shim in
`scripts/windows/npm.cmd`.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the project layout and how to add a courier.

## Version history

See [CHANGELOG.md](CHANGELOG.md).

Source code and issues: [github.com/hasibulrag/n8n-nodes-dipty-courier](https://github.com/hasibulrag/n8n-nodes-dipty-courier).

## License

[MIT](LICENSE)
