"use client"

import { useState, type FormEvent } from "react"
import { ArrowRight, ChevronRight, Search, SlidersHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatPrice, getItemAvailability, type Item, type Notification, type SearchMode } from "@/lib/abang"
import { NotificationCenter } from "./notification-center"
import { PormaMark, StatusBadge } from "./ui"
import { SearchModeToggle } from "./search-mode-toggle"

export function SearchScreen({
  items,
  notifications,
  onSearch,
  onSelectItem,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}: {
  items: Item[]
  notifications: Notification[]
  onSearch: (query: string, mode: SearchMode) => void
  onSelectItem: (item: Item) => void
  onMarkNotificationRead: (id: string) => void | Promise<void>
  onMarkAllNotificationsRead: () => void | Promise<void>
}) {
  const [query, setQuery] = useState("")
  const [mode, setMode] = useState<SearchMode>("items")
  const [selectedCategory, setSelectedCategory] = useState("All categories")
  const categories = Array.from(new Set(items.map((item) => item.category))).sort((a, b) => a.localeCompare(b))
  const featuredItems = (selectedCategory === "All categories"
    ? items
    : items.filter((item) => item.category === selectedCategory)
  ).slice(0, 4)
  const shops = Array.from(new Map(items.map((item) => [item.store, item])).values())

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSearch(query.trim(), mode)
  }

  return (
    <main className="flex min-h-full flex-col gap-4 px-4 pb-6 pt-3">
      <header className="flex items-center gap-2">
        <PormaMark className="size-9 shrink-0" />
        <form onSubmit={submitSearch} className="flex min-w-0 flex-1 items-center gap-1.5">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search {mode === "items" ? "dresses, shops, and reviews" : "shops"}</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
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
        <NotificationCenter
          notifications={notifications}
          onMarkRead={onMarkNotificationRead}
          onMarkAllRead={onMarkAllNotificationsRead}
        />
      </header>

      <section aria-label="Search Pormá">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Search for</p>
          <SearchModeToggle value={mode} onChange={setMode} />
        </div>
        <p className="text-[9px] leading-relaxed text-muted-foreground">
          {mode === "items"
            ? "Find dresses by name, description, shop, or review."
            : "Find boutiques by shop name, owner, or city."}
        </p>
      </section>

      <section aria-label="Occasion wear collection" className="relative isolate flex min-h-[150px] overflow-hidden rounded-[24px] bg-primary px-4 py-4 text-white shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/dress-hero.png" alt="" aria-hidden="true" className="absolute inset-0 z-0 size-full object-cover" />
        <span aria-hidden="true" className="absolute inset-0 z-0 bg-gradient-to-r from-neutral-950/65 via-neutral-950/35 to-neutral-950/10" />
        <div className="relative z-10 flex max-w-[80%] flex-col items-start justify-center">
          <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-white/80">Formalwear for the moment</p>
          <h1 className="mt-1.5 text-[19px] font-semibold leading-[1.08] tracking-tight">Find a look worth remembering.</h1>
          <button
            type="button"
            onClick={() => onSearch("", "items")}
            className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-card px-3 text-[9px] font-semibold text-neutral-950 transition hover:bg-card/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Browse all dresses <ArrowRight aria-hidden="true" className="size-3" />
          </button>
        </div>
      </section>

      <section aria-label="Refine dresses" className="rounded-[22px] border border-border bg-card p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[10px] font-semibold text-foreground">
            <SlidersHorizontal aria-hidden="true" className="size-3.5" />
            Refine dresses
          </h2>
          <button
            type="button"
            onClick={() => onSearch("", "items")}
            className="inline-flex min-h-7 items-center gap-0.5 rounded-full px-2 text-[9px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            See all <ChevronRight aria-hidden="true" className="size-3.5" />
          </button>
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter dresses by category">
          {["All categories", ...categories].map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
              className={cn(
                "min-h-7 shrink-0 rounded-full border px-2.5 text-[9px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                selectedCategory === category
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground/75 hover:border-foreground/30",
              )}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="featured-dresses-title">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">The occasion edit</p>
            <h2 id="featured-dresses-title" className="mt-0.5 text-[14px] font-semibold text-foreground">
              {selectedCategory === "All categories" ? "Featured dresses" : `${selectedCategory} dresses`}
            </h2>
          </div>
          <button type="button" onClick={() => onSearch("", "items")} className="inline-flex min-h-8 items-center gap-0.5 rounded-full px-2 text-[10px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            See all <ChevronRight aria-hidden="true" className="size-3.5" />
          </button>
        </div>
        {featuredItems.length ? (
          <ul className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
            {featuredItems.map((item) => (
              <li key={item.id} className="w-[132px] shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="group block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <span className="relative block aspect-[4/5] overflow-hidden rounded-[18px] bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.image} alt={item.name} className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    <StatusBadge status={getItemAvailability(item)} className="absolute left-2 top-2 text-[8px]" />
                  </span>
                  <span className="mt-1.5 flex flex-col gap-0.5">
                    <span className="truncate text-[10px] font-semibold text-foreground">{item.name}</span>
                    <span className="truncate text-[9px] text-muted-foreground">{item.store}</span>
                    <span className="text-[9px] font-medium text-foreground">{formatPrice(item.pricePerDay)} / day</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-card px-3 py-4 text-center text-[10px] text-muted-foreground">
            {selectedCategory === "All categories" ? "New dresses will appear here soon." : `No ${selectedCategory.toLowerCase()} dresses yet.`}
          </p>
        )}
      </section>

      <section aria-labelledby="shops-title" className="rounded-[22px] border border-border bg-card p-3.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Local boutiques</p>
            <h2 id="shops-title" className="mt-0.5 text-[13px] font-semibold text-foreground">Browse by shop</h2>
          </div>
          <button type="button" onClick={() => { setMode("stores"); onSearch("", "stores") }} className="inline-flex min-h-8 items-center gap-0.5 rounded-full px-2 text-[9px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            All shops <ChevronRight aria-hidden="true" className="size-3.5" />
          </button>
        </div>
        {shops.length ? (
          <ul className="flex flex-col gap-2">
            {shops.slice(0, 2).map((item) => (
              <li key={item.store}>
                <button
                  type="button"
                  onClick={() => onSearch(item.store, "items")}
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-secondary/70 px-3 py-2 text-left transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[10px] font-semibold text-foreground">{item.store}</span>
                    <span className="mt-0.5 block truncate text-[9px] text-muted-foreground">{item.storeLocation} · {item.storeOwner}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[10px] text-muted-foreground">Boutiques will appear here soon.</p>
        )}
      </section>
    </main>
  )
}
