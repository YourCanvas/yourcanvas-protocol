# AGENTS.md

| Rule | Enforced by |
|---|---|
| Keep a change small and say what it changes: every repo that pins this package takes it | judgment |
| A release is a new version tagged only with `pnpm tag`; the repos that use it re-pin on that tag | `tools/tag.ts` |
| What the assistant can newly use goes in `src/widget/guide.ts`, generated from its list where it can be | `test/guide.test.ts` for the lists; judgment for the rest |
| A new field or a loosened rule in a source's package adds its test to `sourceFormatOf` | judgment |
