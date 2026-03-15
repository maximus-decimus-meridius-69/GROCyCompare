# Quick Grocery Compare

Hyderabad-only grocery price comparison MVP built with Next.js and Playwright.

## What it does

- Accepts a product search from the UI.
- Uses a server-side Playwright scraper against quickcompare.in.
- Forces a Hyderabad geolocation during scraping.
- Extracts product cards and per-store prices.
- Applies a heuristic relevance filter to suppress weak title matches.
- Ranks the cheapest visible offer for each product.

## Why this approach

This project avoids scraping Blinkit, Instamart, and BigBasket individually. Instead, it scrapes quickcompare.in as the aggregation layer, which is simpler for an MVP but still fragile because the upstream site can change.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3001 and search for products like `milk`, `atta`, or `rice`.

The app is pinned to port 3001 because port 3000 is already in use by another local process in this environment.

## API

The app exposes a single route:

```text
GET /api/search?q=milk
```

Example response fields:

- `query`
- `location`
- `source`
- `productCount`
- `products[]`
- `products[].offers[]`
- `cheapestOverall`

## Limitations

- This is a prototype, not a reliable production data pipeline.
- quickcompare.in may change selectors or behavior at any time.
- Results are location-sensitive and currently hardcoded to Hyderabad geolocation.
- Search relevance is heuristic and query-specific, so some edge cases will still need tuning.
- Retailer links are not extracted yet; the app focuses on store names and prices.

# GROCyCompare