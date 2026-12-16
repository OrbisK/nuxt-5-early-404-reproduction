# Nuxt 5: early 404 + `ssr: false` route rule → OOM

```sh
pnpm install
pnpm build
node .output/server/index.mjs
curl localhost:3000/does-not-exist
```

Expected: 404. Actual: no response, then `JavaScript heap out of memory`.

Works with `experimental: { early404: false }`, without the plugin, or with global `ssr: false`.
