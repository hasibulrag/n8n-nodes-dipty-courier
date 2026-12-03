@AGENTS.md

# Dipty Courier — project rules

These rules override anything generic above. Read them before every task.

## What this is
- npm package `n8n-nodes-dipty-courier`, n8n display name **"Dipty Courier"**.
- An **unofficial** n8n community node for Bangladeshi courier services.
  Phase 1 = Pathao only. Not affiliated with Pathao (README must say so).
- Must stay eligible for n8n **verified community nodes**: TypeScript,
  **zero runtime dependencies** (only `peerDependencies: n8n-workflow`),
  `npm run lint` and `npm run build` must pass with no warnings.

## Language
- Talk to the user (Joy) in **Bengali (বাংলা)**.
- All code, comments, commit messages and docs are in **English**.

## Scope
- Phase 1 (built): credential `diptyCourierPathaoApi`, node `Dipty Courier` with
  resources Order (Create, Bulk Create, Get Status, Calculate Price),
  Location (List Cities / Zones / Areas) and Store (Create, List).
- Phase 2 (built in 0.3.0-beta): `Dipty Courier Trigger` webhook node for
  Pathao status updates, credential `diptyCourierPathaoWebhookApi`. The Pathao
  logic lives in `src/couriers/pathao/webhook.ts`.
  - Facts from the official merchant panel docs (2026-12-04):
    - The handshake `{"event":"webhook_integration"}` must get a 202 plus the
      response header `X-Pathao-Merchant-Webhook-Integration-Secret`.
    - Every request carries `X-PATHAO-Signature`, which is the plain Secret
      the merchant typed.
    - Reply within 10 s.
    - There is no API to register webhooks, so the lifecycle methods are
      intentionally no-ops.
  - The per-event payload schema and the exact `event` strings are NOT
    documented. They stay unverified until the first real Pathao event is
    captured. Until then, keep the raw-body passthrough and the lenient
    event matching.
- Future couriers: Steadfast, RedX.

## Architecture: adapter pattern
- `src/couriers/types.ts` defines the courier-agnostic `CourierAdapter`
  interface and shared input/output types.
- Each courier lives in `src/couriers/<courier>/` and implements
  `CourierAdapter`. All courier-specific URLs, paths and field names stay
  inside that folder (`endpoints.ts`, `mappers.ts`).
- `src/couriers/registry.ts` maps a courier key to its adapter + credential.
- The node files in `nodes/DiptyCourier/` only read parameters, call the
  adapter and shape n8n output. They must never contain Pathao URLs or
  Pathao field names directly.
- Adding a courier = new adapter folder + new credential + registry entry.
  The node should not need to be rewritten.

## Security
- **Never hard-code credentials**, tokens, client IDs/secrets, or sandbox
  test accounts anywhere (code, tests, docs, fixtures). Credentials live only
  in n8n's credential system.
- Sensitive credential fields use `typeOptions: { password: true }`.
- Never log tokens or credential values.

## Pathao API source of truth
- Endpoints and field limits checked against Pathao's official Merchant API
  documentation (merchant.pathao.com → Developer API, needs a merchant login),
  copied by the user on 2026-12-04. The docs list no cancel endpoint.
- Originally cross-checked SDKs: `pathao-merchant-sdk` (npm), `routexpress-bd` (npm),
  `enuenan/pathao-courier` and `codeboxr/pathao-courier` (PHP).
- The SDKs disagreed on two paths. Sandbox testing confirmed
  `/aladdin/api/v1/city-list` and `/aladdin/api/v1/orders/{id}/info`;
  the fallback paths were removed. Every endpoint in
  `src/couriers/pathao/endpoints.ts` has been confirmed on sandbox, but not
  yet on Live. Store Create (`POST /stores`) was tested on sandbox on
  2026-12-04. Still untested: the `refresh_token` grant on `/issue-token`
  (needs an expired token).
- Do NOT guess new endpoints or field names. Find a source first and show
  the user before writing API code.

## Conventions
- Programmatic-style node (needs token pre-auth, dependent dropdowns,
  bulk requests, phone normalisation and custom error shaping).
- Phone numbers go through `src/utils/phone.ts` (`normalizeBdPhone`) before
  being sent to any courier.
- Errors: use `NodeApiError` for API failures and `NodeOperationError` for
  input/validation problems, with a clear human-readable message built by
  `src/utils/errors.ts`. Always support `continueOnFail()`.
- After every change: `npm run lint` then `npm run build`, fix everything.
- If the package version changes, update `CHANGELOG.md`.
- GitHub repo: github.com/hasibulrag/n8n-nodes-dipty-courier (public,
  `main` pushed; no npm release yet). npm author: Hasibul Islam (DiptyAI) <ragagentai@gmail.com>.
- Publishing happens only from `.github/workflows/publish.yml` (GitHub
  release → npm with provenance). Never run `npm publish` or push locally
  unless the user asks.
