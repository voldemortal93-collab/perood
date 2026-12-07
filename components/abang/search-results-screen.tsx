"use client"

import { useMemo, useState, type FormEvent } from "react"
import { ArrowLeft, ArrowRight, MapPin, Search, SlidersHorizontal, Store } from "lucide-react"
import { formatPrice, getItemAvailability, type Item, type SearchMode } from "@/lib/abang"
import { cn } from "@/lib/utils"
import { PormaMark, StatusBadge } from "./ui"
import { SearchModeToggle } from "./search-mode-toggle"

type ShopResult = {
  name: string
  owner: string
  location: string
  items: Item[]
}

type SortMode = "relevance" | "price-low" | "price-high"

export function SearchResultsScreen({
  items,
  query,
  mode,
  onBack,
  onSearch,
  onSelectItem,
}: {
  items: Item[]
  query: string
  mode: SearchMode
  onBack: () => void
  onSearch: (query: string, mode: SearchMode) => void
  onSelectItem: (item: Item) => void
}) {
  const [queryDraft, setQueryDraft] = useState(query)
  const [category, setCategory] = useState("All categories")
  const [minPrice, setMinPrice] = useState("")
  const [maxPrice, setMaxPrice] = useState("")
  const [sortMode, setSortMode] = useState<SortMode>("relevance")
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const categories = useMemo(
    () => ["All categories", ...Array.from(new Set(items.map((item) => item.category))).sort((a, b) => a.localeCompare(b))],
    [items],
  )

  const matchingItems = useMemo(() => {
    const minimum = minPrice === "" ? null : Number(minPrice)
    const maximum = maxPrice === "" ? null : Number(maxPrice)
    const result = items.filter((item) => {
      const searchableText = [
        item.name,
        item.description,
        item.category,
        item.store,
        item.storeOwner,
        item.storeLocation,
        ...item.reviews.flatMap((review) => [review.reviewerName, review.comment]),
      ].join(" ").toLocaleLowerCase()
      const matchesQuery = !normalizedQuery || searchableText.includes(normalizedQuery)
      const matchesCategory = category === "All categories" || item.category === category
      const matchesMinimum = minimum === null || !Number.isFinite(minimum) || item.pricePerDay >= minimum
      const matchesMaximum = maximum === null || !Number.isFinite(maximum) || item.pricePerDay <= maximum
      return matchesQuery && matchesCategory && matchesMinimum && matchesMaximum
    })

    if (sortMode === "price-low") return result.sort((a, b) => a.pricePerDay - b.pricePerDay)
    if (sortMode === "price-high") return result.sort((a, b) => b.pricePerDay - a.pricePerDay)
    return result
  }, [category, items, maxPrice, minPrice, normalizedQuery, sortMode])

  const shops = useMemo(() => {
    const grouped = new Map<string, ShopResult>()
    for (const item of items) {
      const shop = grouped.get(item.store) ?? {
        name: item.store,
        owner: item.storeOwner,
        location: item.storeLocation,
        items: [],
      }
      shop.items.push(item)
      grouped.set(item.store, shop)
    }

    return Array.from(grouped.values())
      .filter((shop) => {
        const searchableText = `${shop.name} ${shop.owner} ${shop.location}`.toLocaleLowerCase()
        return !normalizedQuery || searchableText.includes(normalizedQuery)
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [items, normalizedQuery])

  const invalidPriceRange = minPrice !== "" && maxPrice !== "" && Number(minPrice) > Number(maxPrice)

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSearch(queryDraft.trim(), mode)
  }

  function clearFilters() {
    setCategory("All categories")
    setMinPrice("")
    setMaxPrice("")
    setSortMode("relevance")
  }

  return (
    <main className="flex min-h-full flex-col gap-4 px-4 pb-6 pt-3">
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to home"
          className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </button>
        <form onSubmit={submitSearch} className="flex min-w-0 flex-1 items-center gap-1.5">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search {mode === "items" ? "dresses, shops, and reviews" : "shops"}</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={queryDraft}
              onChange={(event) => setQueryDraft(event.target.value)}
              placeholder={mode === "items" ? "Dress or review" : "Shop or city"}
              className="h-9 w-full min-w-0 rounded-full border border-input bg-card pl-9 pr-3 text-[10px] outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            />
          </label>
          <button
            type="submit"
            aria-label="Search"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </form>
      </header>

      <section aria-labelledby="search-results-title" className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <PormaMark className="size-7" />
          <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Search results</p>
        </div>
        <h1 id="search-results-title" className="break-words text-[20px] font-semibold leading-tight tracking-tight text-foreground">
          {query ? `Results for “${query}”` : mode === "items" ? "All dresses" : "All shops"}
        </h1>
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          {mode === "items"
            ? "Search by dress name, description, shop, or review."
            : "Find shops by name, owner, or location."}
        </p>
        <SearchModeToggle value={mode} onChange={(nextMode) => onSearch(queryDraft.trim(), nextMode)} className="self-start" />
      </section>

      {mode === "items" ? (
        <>
          <section aria-label="Dress filters" className="rounded-2xl border border-border bg-card p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold text-foreground">
              <SlidersHorizontal aria-hidden="true" className="size-3.5" />
              Refine dresses
            </div>
            <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by dress type">
              {categories.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={category === value}
                  onClick={() => setCategory(value)}
                  className={cn(
                    "min-h-7 shrink-0 rounded-full border px-2.5 text-[9px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    category === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground/75 hover:border-foreground/30",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="grid min-w-0 gap-1 text-[9px] font-medium text-muted-foreground">
                Minimum price (PHP)
                <input
                  type="number"
                  min="0"
                  step="50"
                  inputMode="numeric"
                  value={minPrice}
                  onChange={(event) => setMinPrice(event.target.value)}
                  placeholder="No minimum"
                  className="h-9 min-w-0 rounded-xl border border-input bg-background px-2.5 text-[10px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                />
              </label>
              <label className="grid min-w-0 gap-1 text-[9px] font-medium text-muted-foreground">
                Maximum price (PHP)
                <input
                  type="number"
                  min="0"
                  step="50"
                  inputMode="numeric"
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(event.target.value)}
                  placeholder="No maximum"
                  className="h-9 min-w-0 rounded-xl border border-input bg-background px-2.5 text-[10px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                />
              </label>
            </div>
            <label className="mt-2 grid gap-1 text-[9px] font-medium text-muted-foreground">
              Sort by
              <select
                value={sortMode}
                onChange={(event) => setSortMode(event.target.value as SortMode)}
                className="h-9 w-full rounded-xl border border-input bg-background px-2.5 text-[10px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                <option value="relevance">Relevance</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
            </label>
            {invalidPriceRange ? (
              <p role="alert" className="mt-2 text-[9px] font-medium text-destructive">Minimum price must be lower than maximum price.</p>
            ) : null}
          </section>

          <section aria-labelledby="dress-results-heading" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="dress-results-heading" className="text-[12px] font-semibold text-foreground">
                {matchingItems.length} {matchingItems.length === 1 ? "dress" : "dresses"}
              </h2>
              <button type="button" onClick={clearFilters} className="text-[9px] font-medium text-muted-foreground underline underline-offset-2">
                Clear filters
              </button>
            </div>
            {matchingItems.length ? (
              <ul className="grid grid-cols-2 gap-2.5">
                {matchingItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="group block w-full overflow-hidden rounded-[18px] border border-border bg-card text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <span className="relative block aspect-[4/5] overflow-hidden bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.image} alt={item.name} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                        <StatusBadge status={getItemAvailability(item)} className="absolute left-2 top-2 text-[8px]" />
                      </span>
                      <span className="flex flex-col gap-1 p-2.5">
                        <span className="truncate text-[11px] font-semibold text-foreground">{item.name}</span>
                        <span className="truncate text-[9px] text-muted-foreground">{item.store}</span>
                        <span className="text-[10px] font-semibold text-foreground">{formatPrice(item.pricePerDay)} <span className="font-normal text-muted-foreground">/ day</span></span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center">
                <p className="text-[11px] font-semibold text-foreground">No dresses match these filters</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Try another type, price range, or search term.</p>
              </div>
            )}
          </section>
        </>
      ) : (
        <section aria-labelledby="shop-results-heading" className="flex flex-col gap-2.5">
          <h2 id="shop-results-heading" className="text-[12px] font-semibold text-foreground">
            {shops.length} {shops.length === 1 ? "shop" : "shops"}
          </h2>
          {shops.length ? (
            <ul className="flex flex-col gap-2.5">
              {shops.map((shop) => {
                const startingPrice = Math.min(...shop.items.map((item) => item.pricePerDay))
                return (
                  <li key={shop.name} className="rounded-2xl border border-border bg-card p-3.5 shadow-sm">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                        <Store aria-hidden="true" className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[12px] font-semibold text-foreground">{shop.name}</h3>
                        <p className="mt-0.5 truncate text-[9px] text-muted-foreground">Owned by {shop.owner}</p>
                        <p className="mt-1 flex items-center gap-1 text-[9px] text-muted-foreground">
                          <MapPin aria-hidden="true" className="size-3 shrink-0" />
                          <span className="truncate">{shop.location}</span>
                        </p>
                        <p className="mt-2 text-[9px] font-medium text-foreground">
                          {shop.items.length} {shop.items.length === 1 ? "dress" : "dresses"} · from {formatPrice(startingPrice)} / day
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSearch(shop.name, "items")}
                      className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-[10px] font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      View dresses <ArrowRight aria-hidden="true" className="size-3.5" />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center">
              <p className="text-[11px] font-semibold text-foreground">No shops found</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Try searching by another shop name or city.</p>
            </div>
          )}
        </section>
      )}
    </main>
  )
}
