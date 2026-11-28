# Lighthouse results

Run against the production build (`vite preview`, gzip on), Lighthouse 13, Chromium headless.
Mobile = Lighthouse default (Moto G Power, simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset.

| Page | Form factor | Performance | Accessibility | Best practices | SEO | FCP | LCP | CLS | TBT | Speed Index |
|---|---|---|---|---|---|---|---|---|---|---|
| home | mobile | 99 | 100 | 100 | 100 | 1.08 s | 1.08 s | 0.000 | 115 ms | 1.08 s |
| home | desktop | 100 | 100 | 100 | 100 | 0.29 s | 0.62 s | 0.000 | 0 ms | 0.34 s |
| products | mobile | 99 | 100 | 100 | 100 | 0.78 s | 2.25 s | 0.000 | 29 ms | 0.78 s |
| products | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.49 s | 0.000 | 0 ms | 0.22 s |
| pro | mobile | 100 | 100 | 100 | 100 | 0.83 s | 0.83 s | 0.000 | 0 ms | 0.83 s |
| pro | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.22 s | 0.000 | 0 ms | 0.22 s |
| careers | mobile | 99 | 100 | 100 | 100 | 0.81 s | 2.18 s | 0.000 | 0 ms | 0.81 s |
| careers | desktop | 100 | 100 | 100 | 100 | 0.22 s | 0.49 s | 0.000 | 0 ms | 0.22 s |

**INP** (mobile timespan on the home page: open and close the menu, open a product list, open the lightbox, next photo, close): 120 ms.
A navigation run cannot measure INP; TBT above is its lab stand-in.

Audits scoring under 90:
- home mobile: network-dependency-tree-insight, max-potential-fid, mainthread-work-breakdown
- home desktop: image-delivery-insight, network-dependency-tree-insight
- products mobile: image-delivery-insight, network-dependency-tree-insight
- products desktop: network-dependency-tree-insight
- pro mobile: network-dependency-tree-insight
- pro desktop: image-delivery-insight, network-dependency-tree-insight
- careers mobile: image-delivery-insight, network-dependency-tree-insight
- careers desktop: network-dependency-tree-insight
