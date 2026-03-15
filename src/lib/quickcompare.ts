import { chromium } from "playwright";

import type { ProductMatch, SearchResponse } from "@/lib/types";

const HOME_URL = "https://quickcompare.in";
const HYDERABAD_LOCATION = "Hyderabad, Telangana";
const CACHE_TTL_MS = 5 * 60 * 1000;
const CARD_SELECTOR = "div.flex.flex-col.gap-2.rounded-md";
const STOP_WORDS = new Set(["a", "an", "and", "for", "in", "of", "on", "or", "the", "to", "with"]);

const QUERY_CONFLICT_TERMS: Record<string, string[]> = {
  milk: [
    "bar",
    "biscuit",
    "bread",
    "buttermilk",
    "cafe",
    "candy",
    "cheese",
    "chocolate",
    "coffee",
    "condensed",
    "cookie",
    "curd",
    "fantasy",
    "frappe",
    "flavour",
    "flavoured",
    "ghee",
    "ice",
    "latte",
    "lassi",
    "mug",
    "noodle",
    "paneer",
    "powder",
    "shake",
    "silk",
    "smoodh",
    "sweet",
    "tea",
    "whitener",
    "yogurt",
  ],
};

const STRICT_QUERY_PROFILES: Record<
  string,
  {
    requiredAny: string[];
    excluded: string[];
    minimumMatches: number;
  }
> = {
  milk: {
    requiredAny: ["milk"],
    excluded: QUERY_CONFLICT_TERMS.milk,
    minimumMatches: 4,
  },
};

const hydCoordinates = {
  latitude: 17.385,
  longitude: 78.4867,
};

const cache = new Map<string, { expiresAt: number; result: SearchResponse }>();

function normalizeWhitespace(value: string | null | undefined) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function normalizeForMatching(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function stemToken(token: string) {
  if (token.endsWith("ies") && token.length > 4) {
    return `${token.slice(0, -3)}y`;
  }

  if (token.endsWith("es") && token.length > 4) {
    return token.slice(0, -2);
  }

  if (token.endsWith("s") && token.length > 3) {
    return token.slice(0, -1);
  }

  return token;
}

function tokenize(value: string) {
  return normalizeForMatching(value)
    .split(" ")
    .map((token) => stemToken(token.trim()))
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function scoreProductMatch(product: ProductMatch, query: string) {
  const queryTokens = tokenize(query);

  if (queryTokens.length === 0) {
    return 0;
  }

  const titleText = normalizeForMatching(`${product.brand} ${product.title}`);
  const titleTokens = tokenize(`${product.brand} ${product.title}`);
  const titleTokenSet = new Set(titleTokens);
  const normalizedPhrase = normalizeForMatching(query);
  const firstWords = titleTokens.slice(0, Math.min(titleTokens.length, queryTokens.length + 1));

  let score = 0;
  let matchedTokens = 0;

  if (normalizedPhrase && titleText.includes(normalizedPhrase)) {
    score += 90;
  }

  for (const token of queryTokens) {
    if (titleTokenSet.has(token)) {
      matchedTokens += 1;
      score += 45;
      continue;
    }

    if (titleTokens.some((candidate) => candidate.startsWith(token) || token.startsWith(candidate))) {
      score += 18;
    }
  }

  if (queryTokens.every((token, index) => firstWords[index] === token)) {
    score += 30;
  }

  for (const token of queryTokens) {
    const conflicts = QUERY_CONFLICT_TERMS[token] ?? [];

    for (const conflict of conflicts) {
      if (titleTokenSet.has(conflict)) {
        score -= 30;
      }
    }
  }

  if (queryTokens.length > 1 && matchedTokens < Math.ceil(queryTokens.length / 2)) {
    score -= 40;
  }

  if (queryTokens.length === 1 && matchedTokens === 0) {
    score = 0;
  }

  return score;
}

function applyStrictQueryProfile(products: ProductMatch[], query: string) {
  const normalizedQuery = tokenize(query).join(" ");
  const profile = STRICT_QUERY_PROFILES[normalizedQuery];

  if (!profile) {
    return products;
  }

  const filteredProducts = products.filter((product) => {
    const tokens = new Set(tokenize(`${product.brand} ${product.title}`));
    const hasRequiredToken = profile.requiredAny.some((token) => tokens.has(token));
    const hasExcludedToken = profile.excluded.some((token) => tokens.has(token));
    return hasRequiredToken && !hasExcludedToken;
  });

  return filteredProducts.length >= profile.minimumMatches ? filteredProducts : products;
}

function filterRelevantProducts(products: ProductMatch[], query: string) {
  const strictProducts = applyStrictQueryProfile(products, query);
  const scoredProducts = strictProducts
    .map((product) => ({
      product,
      score: scoreProductMatch(product, query),
    }))
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      const leftPrice = left.product.cheapestOffer?.price ?? Number.POSITIVE_INFINITY;
      const rightPrice = right.product.cheapestOffer?.price ?? Number.POSITIVE_INFINITY;
      return leftPrice - rightPrice;
    });

  const queryTokens = tokenize(query);
  const minimumScore = queryTokens.length > 1 ? 55 : 40;
  const relevantProducts = scoredProducts
    .filter((entry) => entry.score >= minimumScore)
    .map((entry) => entry.product)
    .slice(0, 24);

  return {
    products: relevantProducts.length > 0 ? relevantProducts : strictProducts.slice(0, 24),
    usedFallback: relevantProducts.length === 0,
  };
}

export async function searchQuickCompare(query: string): Promise<SearchResponse> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    throw new Error("Search query is required.");
  }

  const cacheKey = trimmedQuery.toLowerCase();
  const cachedResult = cache.get(cacheKey);

  if (cachedResult && cachedResult.expiresAt > Date.now()) {
    return cachedResult.result;
  }

  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      locale: "en-IN",
      geolocation: hydCoordinates,
      permissions: ["geolocation"],
      viewport: { width: 1440, height: 1600 },
    });

    const page = await context.newPage();

    const searchInput = page.getByPlaceholder("Search to compare prices, availability");
    await page.goto(HOME_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await searchInput.waitFor({ state: "visible", timeout: 20_000 });

    await searchInput.fill(trimmedQuery);
    await searchInput.press("Enter");

    await page.waitForTimeout(2_000);

    let hasSettled = false;

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const cardCount = await page.locator(CARD_SELECTOR).count();

      if (cardCount > 0) {
        hasSettled = true;
        break;
      }

      const pageText = await page.locator("body").innerText();

      if (pageText.includes("No products") || pageText.includes("No results")) {
        hasSettled = true;
        break;
      }

      if (attempt === 2) {
        await searchInput.press("Enter").catch(() => undefined);
      }

      await page.waitForTimeout(1_500);
    }

    if (!hasSettled) {
      throw new Error("Timed out while waiting for quickcompare search results.");
    }

    const locationText =
      normalizeWhitespace(
        await page.locator("button").evaluateAll((nodes) => {
          const match = nodes
            .map((node) => (node.textContent ?? "").replace(/\s+/g, " ").trim())
            .find((text) => text.startsWith("Delivering to"));

          return match ?? "";
        }),
      ) || HYDERABAD_LOCATION;

    const products = (await page.locator(CARD_SELECTOR).evaluateAll((cards) => {
      const clean = (value: string | null | undefined) => value?.replace(/\s+/g, " ").trim() ?? "";
      const parseMoney = (value: string) => {
        const cleaned = value.replace(/[^\d.]/g, "");
        const parsed = Number.parseFloat(cleaned);
        return Number.isFinite(parsed) ? parsed : null;
      };

      return cards
        .map((card) => {
          const root = card as HTMLElement;
          const text = clean(root.innerText);

          if (!text.includes("Compare") || !text.includes("₹")) {
            return null;
          }

          const brand = clean(root.querySelector("div.line-clamp-1")?.textContent);
          const title = clean(root.querySelector("div.line-clamp-2")?.textContent);
          const image =
            root.querySelector<HTMLImageElement>('img[alt=""], img:not([alt])')?.src ??
            root.querySelector<HTMLImageElement>("img")?.src ??
            null;

          const offers = Array.from(root.querySelectorAll("div.rounded-xl"))
            .map((offerNode) => {
              const offer = offerNode as HTMLElement;
              const offerText = clean(offer.innerText);
              const store = clean(offer.querySelector<HTMLImageElement>("img[alt]")?.alt) || "Unknown";
              const priceValues = Array.from(offer.querySelectorAll("span"))
                .filter((span) => span.querySelector("span") === null)
                .map((span) => clean(span.textContent))
                .filter((value) => value.startsWith("₹"))
                .map(parseMoney)
                .filter((value): value is number => value !== null);
              const uniquePriceValues = [...new Set(priceValues)];
              const quantity = clean(offer.querySelector("div.text-sm")?.textContent) || null;
              const etaMatch = offerText.match(/(\d+\s*(?:min|mins|hr|hrs))/i);
              const price = uniquePriceValues.length > 0 ? Math.min(...uniquePriceValues) : null;
              const highestPrice = uniquePriceValues.length > 1 ? Math.max(...uniquePriceValues) : null;
              const originalPrice = highestPrice && price !== null && highestPrice > price ? highestPrice : null;

              if (price === null) {
                return null;
              }

              return {
                store,
                price,
                originalPrice,
                quantity,
                eta: etaMatch?.[1] ?? null,
                isQuickDelivery: /Quick Delivery/i.test(offerText),
              };
            })
            .filter((offer) => offer !== null)
            .sort((left, right) => left.price - right.price);

          if (!title || offers.length === 0) {
            return null;
          }

          return {
            brand,
            title,
            image,
            offers,
            cheapestOffer: offers[0] ?? null,
          };
        })
        .filter((product) => product !== null)
        .sort((left, right) => {
          const leftPrice = left.cheapestOffer?.price ?? Number.POSITIVE_INFINITY;
          const rightPrice = right.cheapestOffer?.price ?? Number.POSITIVE_INFINITY;
          return leftPrice - rightPrice;
        })
        .slice(0, 24);
    })) as ProductMatch[];

    const { products: filteredProducts, usedFallback } = filterRelevantProducts(products, trimmedQuery);

    const cheapestOverall = filteredProducts[0]?.cheapestOffer
      ? {
          productTitle: filteredProducts[0].title,
          store: filteredProducts[0].cheapestOffer.store,
          price: filteredProducts[0].cheapestOffer.price,
        }
      : null;

    const result: SearchResponse = {
      query: trimmedQuery,
      location: locationText.replace(/^Delivering to\s*/i, "") || HYDERABAD_LOCATION,
      source: "quickcompare.in",
      searchedAt: new Date().toISOString(),
      productCount: filteredProducts.length,
      products: filteredProducts,
      cheapestOverall,
      notes: [
        "Results are scraped live from quickcompare.in using a Hyderabad geolocation.",
        usedFallback
          ? "No strong title matches were found, so the API returned the raw quickcompare ranking."
          : "A relevance filter was applied to suppress weak title matches before ranking prices.",
        "Upstream product matching and prices can change without notice.",
      ],
    };

    cache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      result,
    });

    return result;
  } finally {
    await browser.close();
  }
}