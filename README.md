# n8n-nodes-dipty-courier

**Dipty Courier** is an n8n community node for Bangladeshi courier services.
Version 0.1 supports **Pathao Courier**: create orders (single and bulk), check
order status, calculate delivery price, and list cities, zones, areas and stores.

> **Unofficial. Not affiliated with Pathao.**
> "Pathao" is a trademark of its owner. This package is an independent integration.

> ⚠️ **Endpoints sourced from community SDKs — verify against official Pathao merchant API docs before Live use.**
> The official Pathao Merchant API docs require a merchant login. The endpoints and field
> names used here were cross-checked across several open-source Pathao SDKs, and every
> operation has been tested against the Pathao **Sandbox**. Test on Sandbox first.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/n8n-community-license/) workflow automation platform.

- [Installation](#installation)
- [Operations](#operations)
- [Credentials](#credentials)
- [Phone numbers](#phone-numbers)
- [Errors](#errors)
- [Compatibility](#compatibility)
- [Development](#development)
- [Roadmap](#roadmap)
- [Version history](#version-history)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/)
in the n8n community nodes documentation and install `n8n-nodes-dipty-courier`.

## Operations

| Resource | Operation | Notes |
|---|---|---|
| Order | Create | One order per input item. City, Zone and Area are optional: left empty, they are not sent at all. |
| Order | Bulk Create | Sends all input items as bulk requests (configurable batch size). Pathao processes bulk orders asynchronously, so consignment IDs are not returned. |
| Order | Get Status | By consignment ID |
| Order | Calculate Price | Store, delivery type, item type, weight, city and zone (city and zone required) |
| Location | List Cities | |
| Location | List Zones | For a city |
| Location | List Areas | For a zone |
| Store | Create | Name, contact, address, City → Zone → Area. Pathao approves new stores, usually within about 1 hour. |
| Store | List | All pickup stores in your merchant account |

Store and city lists are fetched once per run, no matter how many items come in.
Zone and area lists run once per input item, because the city or zone can differ per item.

Store, City, Zone and Area fields are **dropdowns loaded live from Pathao**. Zone depends
on City and Area depends on Zone. You can also pass IDs with an expression.

## Credentials

Create a **Dipty Courier Pathao API** credential:

| Field | Description |
|---|---|
| Environment | `Sandbox` (`courier-api-sandbox.pathao.com`) or `Live` (`api-hermes.pathao.com`) |
| Client ID / Client Secret | From the Pathao merchant panel → Developer API |
| Username (Email) / Password | Your Pathao merchant panel login |

The node requests an access token automatically and stores it, with the refresh token,
encrypted inside the credential. When the token expires (Pathao answers 401), the node
first asks for a new token with the refresh token (`grant_type=refresh_token`); if that
fails it logs in again with the password grant, then retries the request. No credentials are stored in this package's code.

## Phone numbers

Recipient phone numbers are normalised before sending. All of these become `01712345678`:
`+8801712345678`, `8801712345678`, `008801712345678`, `+880 1712-345 678`,
`1712345678`, `০১৭১২৩৪৫৬৭৮`.
Numbers that are not valid Bangladeshi mobile numbers (`01[3-9]` + 8 digits) are rejected
with a clear message before anything is sent to the courier.

## Errors

Errors are translated into plain language, for example:

- `Pathao rejected the credentials while trying to list stores (HTTP 401).` — with a hint
  to check the keys and the Environment.
- `Pathao rejected the request to create the order: Please fix the given errors.` — with
  each field error listed (e.g. `recipient_phone: ...`).
- `Item Weight must be between 0.5 and 10 kg (got "12").` — caught before calling Pathao.

- `Pathao did not respond in time while trying to list areas, please try again.` — every
  request times out after 30 seconds. Network errors are retried once; creating an order is
  retried only if the request never reached Pathao, so it is never created twice.

Inputs are validated before anything is sent, with the input item number in the error:
recipient phone (11 digits after normalising), recipient name 3–100 characters, recipient
address 10–220, item weight 0.5–10 kg, store name and contact name 3–50, store address 15–120.

Turn on **Continue On Fail** to get errors as output items instead of stopping the workflow.

## Compatibility

Built with the official `@n8n/node-cli` (n8n Nodes API version 1). Requires a recent
n8n 1.x version. No runtime dependencies.

## Development

```bash
npm install
npm run lint
npm run build
npm run dev   # starts n8n with this node on http://localhost:5678 (needs Docker or Podman)
```

On Windows, use `npm run dev:win` instead (n8n on http://localhost:5679). It works around
an `@n8n/node-cli` Windows issue where `n8n-node dev` fails with
`Cannot find module ...\node_modules\npm\bin\npm-cli.js`, via the shim in
`scripts/windows/npm.cmd`.

Project layout:

```
credentials/                     n8n credential (Pathao)
nodes/DiptyCourier/              n8n node: description, dropdown loaders, execute
src/couriers/types.ts            courier-agnostic CourierAdapter interface
src/couriers/registry.ts         courier key -> adapter + credential
src/couriers/pathao/             Pathao adapter, endpoints, payload mappers
src/utils/                       phone normaliser, error helpers
```

To add a courier (e.g. Steadfast, RedX): implement `CourierAdapter` in
`src/couriers/<courier>/`, add a credential, and register it in `registry.ts`.

## Roadmap

- **Dipty Courier Trigger**: webhook trigger for Pathao order status updates (phase 2).
- Steadfast and RedX adapters.

## Version history

See [CHANGELOG.md](CHANGELOG.md).
