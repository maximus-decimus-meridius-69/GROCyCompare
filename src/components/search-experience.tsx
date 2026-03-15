"use client";

import { FormEvent, startTransition, useState } from "react";

import type { SearchResponse } from "@/lib/types";

const sampleQueries = ["milk", "atta", "rice", "coffee", "detergent"];

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function SearchExperience() {
  const [query, setQuery] = useState("milk");
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const topProducts = results?.products.slice(0, 12) ?? [];

  async function runSearch(nextQuery: string) {
    const trimmedQuery = nextQuery.trim();

    if (!trimmedQuery) {
      setError("Enter a product name to compare.");
      setResults(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(trimmedQuery)}`);
      const payload = (await response.json()) as SearchResponse | { error?: string };
      const apiError = "error" in payload ? payload.error : undefined;

      if (!response.ok || apiError) {
        throw new Error(apiError || "Unable to fetch prices right now.");
      }

      setResults(payload as SearchResponse);
    } catch (searchError) {
      setResults(null);
      setError(searchError instanceof Error ? searchError.message : "Unable to fetch prices right now.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runSearch(query);
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(255,224,178,0.55),transparent_32%),linear-gradient(180deg,#fffaf1_0%,#f5efe2_45%,#efe7d6_100%)] px-4 py-8 text-stone-900 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
        <section className="overflow-hidden rounded-4xl border border-stone-900/10 bg-white/75 p-6 shadow-[0_24px_80px_rgba(67,46,24,0.14)] backdrop-blur sm:p-8 lg:p-10">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <div className="space-y-6">
              <div className="inline-flex rounded-full border border-amber-900/15 bg-amber-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-amber-900">
                Hyderabad-only grocery compare MVP
              </div>
              <div className="space-y-4">
                <h1 className="max-w-3xl text-4xl font-black tracking-[-0.05em] text-balance text-stone-950 sm:text-5xl lg:text-6xl">
                  Find the cheapest grocery price across Blinkit, Instamart, Zepto, and more.
                </h1>
                <p className="max-w-2xl text-base leading-7 text-stone-700 sm:text-lg">
                  This prototype scrapes quickcompare.in with a Hyderabad geolocation, then ranks the cheapest live offers it can find for your search.
                </p>
              </div>
              <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSubmit}>
                <label className="sr-only" htmlFor="query">
                  Search product
                </label>
                <input
                  id="query"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search milk, atta, rice, coffee..."
                  className="h-14 flex-1 rounded-2xl border border-stone-900/10 bg-white px-5 text-base outline-none ring-0 transition placeholder:text-stone-400 focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={isLoading}
                  className="h-14 rounded-2xl bg-stone-950 px-6 text-base font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-500"
                >
                  {isLoading ? "Scanning live prices..." : "Compare prices"}
                </button>
              </form>
              <div className="flex flex-wrap gap-2">
                {sampleQueries.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      startTransition(() => setQuery(sample));
                      void runSearch(sample);
                    }}
                    className="rounded-full border border-stone-900/10 bg-stone-50 px-3 py-1.5 text-sm font-medium text-stone-700 transition hover:border-stone-900/25 hover:bg-white"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 rounded-[1.75rem] bg-stone-950 p-5 text-stone-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] sm:grid-cols-3 lg:grid-cols-1">
              <div>
                <p className="text-sm uppercase tracking-[0.2em] text-amber-200/80">Coverage</p>
                <p className="mt-2 text-2xl font-bold">Hyderabad</p>
                <p className="mt-1 text-sm text-stone-300">Single-city mode keeps location-specific prices consistent.</p>
              </div>
              <div>
                <p className="text-sm uppercase tracking-[0.2em] text-amber-200/80">Source</p>
                <p className="mt-2 text-2xl font-bold">quickcompare.in</p>
                <p className="mt-1 text-sm text-stone-300">Scraped live instead of integrating each retailer separately.</p>
              </div>
              <div>
                <p className="text-sm uppercase tracking-[0.2em] text-amber-200/80">Caveat</p>
                <p className="mt-2 text-2xl font-bold">Prototype</p>
                <p className="mt-1 text-sm text-stone-300">Prices and matching can break when the upstream site changes.</p>
              </div>
            </div>
          </div>
        </section>

        {error ? (
          <section className="rounded-[1.75rem] border border-red-200 bg-red-50 p-5 text-red-900 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-[0.18em]">Search failed</p>
            <p className="mt-2 text-base">{error}</p>
          </section>
        ) : null}

        {results ? (
          <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
            <article className="rounded-[1.75rem] border border-stone-900/10 bg-white/80 p-6 shadow-[0_18px_60px_rgba(67,46,24,0.08)] backdrop-blur">
              <p className="text-sm uppercase tracking-[0.2em] text-stone-500">Live summary</p>
              <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] text-stone-950">{results.query}</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <div className="rounded-2xl bg-amber-50 p-4">
                  <p className="text-sm uppercase tracking-[0.18em] text-amber-900/70">Cheapest offer</p>
                  <p className="mt-2 text-3xl font-black text-amber-950">
                    {results.cheapestOverall ? formatCurrency(results.cheapestOverall.price) : "No match"}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-amber-950/80">
                    {results.cheapestOverall
                      ? `${results.cheapestOverall.productTitle} on ${results.cheapestOverall.store}`
                      : "No valid offers were found for this search."}
                  </p>
                </div>
                <div className="rounded-2xl bg-stone-100 p-4">
                  <p className="text-sm uppercase tracking-[0.18em] text-stone-500">Search stats</p>
                  <p className="mt-2 text-3xl font-black text-stone-950">{results.productCount}</p>
                  <p className="mt-2 text-sm leading-6 text-stone-700">
                    Products scraped from {results.source} for {results.location}.
                  </p>
                </div>
              </div>
              <div className="mt-6 space-y-2 text-sm leading-6 text-stone-600">
                {results.notes.map((note) => (
                  <p key={note}>{note}</p>
                ))}
              </div>
            </article>

            <div className="grid gap-4">
              {topProducts.map((product) => (
                <article
                  key={`${product.brand}-${product.title}`}
                  className="rounded-[1.75rem] border border-stone-900/10 bg-white/80 p-5 shadow-[0_18px_60px_rgba(67,46,24,0.08)] backdrop-blur"
                >
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-4">
                      <div className="relative h-24 w-24 overflow-hidden rounded-2xl bg-stone-100">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.title}
                            className="h-full w-full object-contain p-2"
                          />
                        ) : null}
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">{product.brand || "Unbranded"}</p>
                        <h3 className="max-w-2xl text-xl font-bold tracking-[-0.03em] text-stone-950">{product.title}</h3>
                        <p className="text-sm text-stone-600">
                          Cheapest: {product.cheapestOffer ? `${formatCurrency(product.cheapestOffer.price)} on ${product.cheapestOffer.store}` : "Unavailable"}
                        </p>
                      </div>
                    </div>
                    {product.cheapestOffer ? (
                      <div className="rounded-2xl bg-stone-950 px-4 py-3 text-white">
                        <p className="text-xs uppercase tracking-[0.18em] text-stone-300">Best price</p>
                        <p className="mt-1 text-2xl font-black">{formatCurrency(product.cheapestOffer.price)}</p>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {product.offers.map((offer) => (
                      <div
                        key={`${product.title}-${offer.store}-${offer.price}-${offer.quantity}`}
                        className="rounded-2xl border border-stone-900/8 bg-stone-50 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-500">{offer.store}</p>
                            <p className="mt-2 text-2xl font-black text-stone-950">{formatCurrency(offer.price)}</p>
                          </div>
                          {offer.originalPrice && offer.originalPrice > offer.price ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-900">
                              was {formatCurrency(offer.originalPrice)}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-3 space-y-1 text-sm text-stone-600">
                          <p>{offer.quantity || "Quantity not listed"}</p>
                          <p>{offer.eta || (offer.isQuickDelivery ? "Quick Delivery" : "ETA unavailable")}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : (
          <section className="rounded-[1.75rem] border border-dashed border-stone-900/15 bg-white/60 p-8 text-center shadow-[0_18px_60px_rgba(67,46,24,0.06)] backdrop-blur">
            <p className="text-sm uppercase tracking-[0.2em] text-stone-500">Ready</p>
            <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] text-stone-950">Run a live Hyderabad search</h2>
            <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-stone-700">
              Start with something simple like milk or atta. The app will scrape quickcompare, then rank the lowest visible offers by product.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}