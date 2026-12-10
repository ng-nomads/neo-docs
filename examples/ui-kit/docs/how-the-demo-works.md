# How the demo works

neo-docs reads this library with the Angular compiler. It builds one static site. The site shows each component live.

```mermaid
flowchart LR
  A[Library source] --> B[neo-docs extract]
  C[Examples and guides] --> B
  B --> D[Static docs site]
  D --> E[GitHub Pages]
```

## Run it yourself

```sh
npm ci
npx neo-docs build --out dist/neo-docs
```
