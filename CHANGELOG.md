# Changelog

## 0.1.0 (unreleased)

- Pathao credential with automatic access token issue and refresh on 401.
- Dipty Courier node:
  - Order: Create, Bulk Create, Get Status, Calculate Price.
  - Location: List Cities, List Zones, List Areas.
  - Store: List.
  - Dynamic dropdowns for Store, City, Zone and Area.
- Bangladeshi phone number normaliser and validator.
- Human-readable error messages.
- Adapter pattern ready for more couriers.
- All Pathao endpoints confirmed on sandbox; the fallback paths for city list
  and order info were removed.
- Fixed: List Stores and List Cities ran once per input item, so the output
  was multiplied (Limit 3 with 3 input items gave 9 stores). They now run once.
- Requests time out after 30 seconds with a clear "did not respond in time"
  error. Network errors are retried once (GET always; order creation only when
  the request never reached Pathao, so orders are never created twice).
