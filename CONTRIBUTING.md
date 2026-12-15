# Contributing to yourcanvas-protocol

Thank you for helping. Every Your Canvas repository pins this package, so changes here stay small, clear, and backwards-compatible where promised.

## Before you start

- **Bugs.** Open an issue first, unless the fix is small and obvious.
- **Contract, format, or schema changes.** Open an issue first to agree on scope before writing code.
- **Sources and widgets.** They live in [yourcanvas-gallery](https://github.com/YourCanvas/yourcanvas-gallery). Ask for a source, or share a source or widget you made, through its [issue forms](https://github.com/YourCanvas/yourcanvas-gallery/issues/new/choose).
- **Security issues.** Never open a public issue. Follow [`SECURITY.md`](SECURITY.md).

## Sign-off and licence

There is no CLA. Every commit needs a sign-off under the [Developer Certificate of Origin](https://developercertificate.org).

```sh
git commit -s -m "Handle empty atom links in feed helper"
```

A check on every pull request verifies the `Signed-off-by` line. Contributions here are licensed under MIT (see [`LICENSE`](LICENSE)). Only bring in MIT-compatible third-party code and never copy code from AGPL repositories into this package.

AI-assisted contributions are welcome. You are responsible for reading, testing, and signing off every line you submit. [`AGENTS.md`](AGENTS.md) holds the repository rules for coding agents.

## Local checks

You need Node 26 or later and pnpm 12. Run the full suite before opening a pull request.

```sh
pnpm install
pnpm typecheck
pnpm lint
pnpm build
pnpm test
```

`pnpm test` runs `test/compatible.test.ts` against the previous release's contracts. If you change a contract schema, regenerate the TypeScript types with `pnpm types` and rebuild with `pnpm build`.

## Pull requests

- Keep one change per pull request, without unrelated cleanup.
- Explain what changed, why, and whether `PROTOCOL` or `OLDEST_PROTOCOL` moved.
- Flag changes to signing, canonical JSON, sealed storage, origin checks, or the widget renderer, and never weaken a compatibility or security test.
