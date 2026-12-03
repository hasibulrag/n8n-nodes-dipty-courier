# Changelog

## 0.3.0-beta (unreleased)

- New **Dipty Courier Trigger** node for Pathao webhooks, with a new
  **Dipty Courier Pathao Webhook API** credential that holds the Webhook Secret
  and the Integration Response Secret.
  - Every accepted request gets HTTP 202 and the
    `X-Pathao-Merchant-Webhook-Integration-Secret` header before the workflow
    runs. This includes the `webhook_integration` handshake.
  - `X-PATHAO-Signature` is checked against the Webhook Secret in constant
    time. A missing or wrong signature gets 401 and does not start the workflow.
  - Events filter: all 24 merchant panel events, all ticked by default, with
    lenient matching (`order.delivered` = `Delivered`).
  - Options: Emit Handshake Event (off) and Emit Unknown Events (on).
  - Output: the raw body unchanged, plus `eventName`, `receivedAt` and helper
    fields lifted from nested data.
  - No auto-registration, because Pathao has no API for it. The README explains
    the manual setup and why the URL must be public HTTPS.

## 0.2.0-beta (unreleased)

- Preparation for n8n verification: MIT LICENSE, CONTRIBUTING.md, reviewer-focused
  README, package metadata (author, bugs, repository), parameter descriptions,
  GitHub Actions publish workflow with npm provenance.
- Docs: endpoints and limits checked against Pathao's official Merchant API
  documentation; Store Create and Auto-Detect From Address tested on Sandbox.
- All Pathao endpoints confirmed on sandbox; the fallback paths for city list
  and order info were removed.
- Fixed: List Stores and List Cities ran once per input item, so the output
  was multiplied (Limit 3 with 3 input items gave 9 stores). They now run once.
- Requests time out after 30 seconds with a clear "did not respond in time"
  error. Network errors are retried once (reads always; writes only when
  the request never reached Pathao, so orders are never created twice).
- Store: Create operation (`POST /stores`) with City → Zone → Area dropdowns.
  The output notes that Pathao approval takes about 1 hour.
- Store validation: name and contact name 3–50 characters, address 15–120,
  contact / secondary / OTP numbers normalised as Bangladeshi mobiles.
- Token refresh now tries `grant_type=refresh_token` first and falls back to
  the password grant if the refresh fails. The refresh token is stored in a
  hidden credential field.
- Order Create / Bulk Create: optional City, Zone and Area dropdowns start with
  "Auto-Detect From Address" (empty value), so leaving them empty no longer shows
  an "unsupported value" warning. Empty values are still left out of the payload.

## 0.1.0 (not published)

- Pathao credential with automatic access token issue and refresh on 401.
- Dipty Courier node:
  - Order: Create, Bulk Create, Get Status, Calculate Price.
  - Location: List Cities, List Zones, List Areas.
  - Store: List.
  - Dynamic dropdowns for Store, City, Zone and Area.
- Bangladeshi phone number normaliser and validator.
- Human-readable error messages.
- Adapter pattern ready for more couriers.
