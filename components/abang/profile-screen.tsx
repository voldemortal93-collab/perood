"use client"

import { ArrowRight, LogOut, Mail, Package, Star, Store, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Item, RentalRequest, RentalReview, SampleUser } from "@/lib/abang"

export function ProfileScreen({
  user,
  requests,
  items,
  receivedReviews,
  onOpenRatingHistory,
  onManageItems,
  onOpenRentals,
  onSignOut,
  signOutError,
}: {
  user: SampleUser
  requests: RentalRequest[]
  items: Item[]
  receivedReviews: RentalReview[]
  onOpenRatingHistory: () => void
  onManageItems: () => void
  onOpenRentals: () => void
  onSignOut: () => void
  signOutError: string
}) {
  const pendingCount = requests.filter((request) => request.status === "Pending Approval").length
  const completedCount = requests.filter((request) => request.status === "Completed").length
  const storeItems = user.type === "owner" ? items.filter((item) => item.store === user.org) : []
  const averageReceivedRating = receivedReviews.length
    ? receivedReviews.reduce((total, review) => total + review.rating, 0) / receivedReviews.length
    : 0

  return (
    <main className="flex min-h-full flex-col gap-4 px-4 pb-5 pt-3">
      <header>
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Account</p>
        <h1 className="mt-1 text-[22px] font-semibold leading-tight tracking-tight text-foreground">Profile &amp; stats</h1>
      </header>

      <section className="rounded-2xl bg-primary p-4 text-primary-foreground">
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-full bg-card/15 text-sm font-semibold">
            {user.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">{user.name}</h2>
            <p className="mt-0.5 truncate text-[10px] text-white/70">
              {user.type === "owner" ? user.org || "Shop Owner" : "Individual renter"}
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 border-t border-white/15 pt-3 text-[10px] text-white/80">
          <Mail aria-hidden="true" className="size-3.5" />
          <span className="truncate">{user.email}</span>
        </div>
      </section>

      <section aria-label="Account statistics" className="grid grid-cols-2 gap-2">
        {user.type === "owner" ? (
          <>
            <StatCard label="Open requests" value={pendingCount} />
            <StatCard label="Shop listings" value={storeItems.length} />
          </>
        ) : (
          <>
            <StatCard label="Completed rentals" value={completedCount} />
            <div className="rounded-2xl border border-border bg-card p-3.5">
              <p className="text-[10px] font-medium text-muted-foreground">Average rating</p>
              <div className="mt-1 flex items-center gap-1.5">
                <Star aria-hidden="true" className="size-4 fill-amber-500 text-amber-500" />
                <p className="text-2xl font-semibold tracking-tight text-foreground">
                  {receivedReviews.length ? averageReceivedRating.toFixed(1) : "—"}
                </p>
              </div>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                {receivedReviews.length} {receivedReviews.length === 1 ? "rating" : "ratings"}
              </p>
            </div>
          </>
        )}
      </section>
      {user.type === "individual" ? (
        <Button
          type="button"
          variant="outline"
          className="h-auto w-full justify-between rounded-xl bg-card px-3.5 py-3 text-left whitespace-normal"
          onClick={onOpenRatingHistory}
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-foreground">
              <Star aria-hidden="true" className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold text-foreground">Ratings history</span>
              <span className="mt-0.5 block break-words text-[10px] text-muted-foreground">
                See the rented dress and feedback for each rating.
              </span>
            </span>
          </span>
          <ArrowRight data-icon="inline-end" />
        </Button>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center gap-3 px-3.5 py-3">
          <span className="grid size-9 place-items-center rounded-full bg-muted text-foreground">
            {user.type === "owner" ? <Store aria-hidden="true" className="size-4" /> : <UserRound aria-hidden="true" className="size-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-foreground">{user.type === "owner" ? "Shop owner account" : "Renter account"}</p>
            <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{user.type === "owner" ? user.org || "Your shop" : user.address || "Home address not added"}</p>
          </div>
        </div>
        <div className="mx-3.5 border-t border-border" />
        <div className="flex items-center gap-3 px-3.5 py-3">
          <span className="grid size-9 place-items-center rounded-full bg-muted text-foreground">
            <Package aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-foreground">{pendingCount} pending {pendingCount === 1 ? "request" : "requests"}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Keep track of updates to your rentals.</p>
          </div>
        </div>
      </section>

      {user.type === "owner" ? (
        <Button type="button" variant="outline" className="h-11 justify-between rounded-xl bg-card px-3.5 text-xs" onClick={onManageItems}>
          <span className="flex items-center gap-2"><Store aria-hidden="true" className="size-4" /> Open my shop</span>
          <ArrowRight data-icon="inline-end" />
        </Button>
      ) : (
        <Button type="button" variant="outline" className="h-11 justify-between rounded-xl bg-card px-3.5 text-xs" onClick={onOpenRentals}>
          <span className="flex items-center gap-2"><Package aria-hidden="true" className="size-4" /> View rental activity</span>
          <ArrowRight data-icon="inline-end" />
        </Button>
      )}

      {signOutError ? <p role="alert" className="text-center text-xs text-destructive">{signOutError}</p> : null}
      <Button type="button" variant="ghost" onClick={onSignOut} className="mt-auto h-10 justify-center gap-2 text-xs text-muted-foreground hover:text-foreground">
        <LogOut aria-hidden="true" className="size-4" /> Sign out
      </Button>
    </main>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3.5">
      <p className="text-[10px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
    </div>
  )
}
