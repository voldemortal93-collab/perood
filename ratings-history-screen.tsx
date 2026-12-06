"use client"

import { ArrowLeft, Package, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { RentalReview } from "@/lib/abang"

export function RatingsHistoryScreen({
  reviews,
  onBack,
}: {
  reviews: RentalReview[]
  onBack: () => void
}) {
  const averageRating = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : 0

  return (
    <main className="flex min-h-full flex-col gap-4 px-4 pb-6 pt-3">
      <header className="flex items-start gap-3">
        <Button type="button" variant="outline" size="icon" aria-label="Back to profile" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </Button>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Your renter profile</p>
          <h1 className="mt-1 text-[22px] font-semibold leading-tight tracking-tight text-foreground">Ratings history</h1>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Shop-owner feedback from the dresses you rented.</p>
        </div>
      </header>

      <section aria-label="Your renter rating" className="rounded-2xl bg-primary p-4 text-primary-foreground">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-foreground/70">Average renter rating</p>
        <div className="mt-2 flex items-center gap-2">
          <Star aria-hidden="true" className="size-5 fill-amber-400 text-amber-400" />
          <p className="text-3xl font-semibold tracking-tight">{reviews.length ? averageRating.toFixed(1) : "—"}</p>
          <p className="pt-2 text-[11px] text-primary-foreground/75">out of 5</p>
        </div>
        <p className="mt-1 text-[10px] text-primary-foreground/75">
          {reviews.length} {reviews.length === 1 ? "shop-owner rating" : "shop-owner ratings"}
        </p>
      </section>

      {reviews.length ? (
        <section aria-labelledby="rating-list-title" className="flex flex-col gap-2.5">
          <h2 id="rating-list-title" className="text-[12px] font-semibold text-foreground">Feedback by rental</h2>
          <ul className="flex flex-col gap-2.5">
            {reviews.map((review) => (
              <li key={review.id}>
                <article className="rounded-2xl border border-border bg-card p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2">
                        <Package aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                        <h3 className="truncate text-[12px] font-semibold text-foreground">{review.itemName || "Rented dress"}</h3>
                      </div>
                      <p className="mt-1 truncate text-[10px] text-muted-foreground">
                        {review.storeName || "Shop"} · {formatReviewDate(review.createdAt)}
                      </p>
                    </div>
                    <span
                      aria-label={`${review.rating} out of 5 stars`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2 py-1 text-[10px] font-semibold text-foreground"
                    >
                      <Star aria-hidden="true" className="size-3 fill-amber-500 text-amber-500" />
                      {review.rating}/5
                    </span>
                  </div>
                  <p className="mt-3 break-words text-[11px] leading-relaxed text-foreground">
                    {review.comment || "No written feedback was added."}
                  </p>
                  <p className="mt-2 text-[9px] text-muted-foreground">Rated by {review.reviewerName}</p>
                </article>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-border bg-card px-5 py-9 text-center">
          <span className="mx-auto grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
            <Star aria-hidden="true" className="size-5" />
          </span>
          <h2 className="mt-3 text-[12px] font-semibold text-foreground">No ratings yet</h2>
          <p className="mx-auto mt-1 max-w-[230px] text-[10px] leading-relaxed text-muted-foreground">
            Shop-owner ratings and feedback will appear here after completed rentals.
          </p>
        </section>
      )}
    </main>
  )
}

function formatReviewDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Date unavailable"
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "medium",
  }).format(date)
}
