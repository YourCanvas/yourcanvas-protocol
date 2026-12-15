<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/your-canvas-dark.png">
    <img src="docs/images/your-canvas-light.png" alt="Your Canvas" width="230">
  </picture><br>
  Protocol
</h1>

<p align="center">
  <a href="https://yourcanvas.ai/download/"><img src="https://img.shields.io/badge/beta-FFD84A" alt="Download the beta"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-5E5A52" alt="MIT"></a>
  <img src="https://img.shields.io/badge/Node-26%2B-2A7146" alt="Node 26 or later">
</p>

<p align="center"><b>Shared formats for sources, tasks and widgets, plus the renderer that draws them.</b></p>

<p align="center">
  <a href="https://yourcanvas.ai/download/">Get the app</a> · <a href="#develop">Develop</a> · <a href="format/README.md">Source format</a> · <a href="https://github.com/YourCanvas/yourcanvas#source-code">All repositories</a>
</p>

A widget written once in the gallery needs to work on a phone, a laptop and a home server. The client, engines, supervisor and gallery use `@yourcanvas/protocol` to agree on what each file means.

## Find a format

| If you’re working on… | Start here |
| --- | --- |
| A new source | [Source format](format/README.md) |
| A widget | [Schema](contracts/widget.schema.json) · [Example tiles](examples/tiles/) · [Renderer](src/view/) |
| A task or canvas | [Task schema](contracts/task.schema.json) · [Canvas schema](contracts/canvas.schema.json) |
| An engine or client | [HTTP API](contracts/openapi.json) · [Commands and events](contracts/interface.json) |

## Use the package

Pin the release archive in `package.json`. The [exports](package.json) list the available imports.

```json
{
  "dependencies": {
    "@yourcanvas/protocol": "https://github.com/YourCanvas/yourcanvas-protocol/releases/download/v0.1.145/yourcanvas-protocol-0.1.145.tgz"
  }
}
```

## Develop

Use Node 26 or later, pnpm 12 and a full clone with tags.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm build
pnpm test
```

Commit the rebuilt `dist/` alongside changes to `src/`.

### Keep clients compatible

[Compatibility tests](test/compatible.test.ts) compare contracts with the previous tag.

- Adding a command, route, field or code leaves the supported range unchanged.
- Changing meaning or removing a feature raises `PROTOCOL`. For removals, raise `OLDEST_PROTOCOL` past the versions that relied on it.
- Keep supervisor routes marked `x-core` unchanged.

---

[Contributing](CONTRIBUTING.md) · [Report a security issue privately](SECURITY.md) · [MIT](LICENSE)
