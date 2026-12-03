# Contributing

Thanks for helping improve Dipty Courier.

## Setup

```bash
npm install
npm run lint
npm run build
npm run dev       # or `npm run dev:win` on Windows
```

`npm run dev` starts n8n with this node loaded. It needs Docker or Podman.

## Rules

- TypeScript only. **No runtime dependencies.** `n8n-workflow` is a peer
  dependency; everything else is a devDependency.
- `npm run lint` and `npm run build` must pass with no errors or warnings.
- Code, comments, docs and UI text are in English.
- Never commit credentials, tokens or sandbox test accounts.
- Do not add or change courier endpoints or field names without a source:
  official docs or a well-known SDK. Link the source in the pull request.
- Update `CHANGELOG.md` for user-visible changes.

## Project layout

```
credentials/           n8n credential (Pathao)
nodes/DiptyCourier/    n8n node: description, dropdown loaders, execute
src/couriers/types.ts  courier-agnostic CourierAdapter interface
src/couriers/registry.ts  courier key -> adapter + credential
src/couriers/pathao/   Pathao adapter, endpoints, payload mappers
src/utils/             phone normaliser, errors, network helpers
```

## Adding a courier

1. Implement `CourierAdapter` in `src/couriers/<courier>/`. Keep all of that
   courier's URLs and field names inside that folder.
2. Add a credential in `credentials/` and list it in `package.json` → `n8n.credentials`.
3. Register the courier in `src/couriers/registry.ts`.

The node itself should not need changes.

## Releasing

Maintainers create a GitHub release from a version tag (e.g. `v0.2.0-beta`).
`.github/workflows/publish.yml` then publishes to npm with provenance.
