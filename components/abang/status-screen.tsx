"use client"

import { useState } from "react"
import { LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "./ui"
import { RentalReviewForm } from "./rental-review-form"
import { formatDateRange, type RentalRequest } from "@/lib/abang"

type ReviewSubmitResult = { success: true } | { success: false; error: string }

export function StatusScreen({
  request,
  justSubmitted,
  onBackToItems,
  onSendMessage,
  onSubmitReview,
}: {
  request: RentalRequest | null
  justSubmitted: boolean
  onBackToItems: () => void
  onSendMessage: (text: string) => Promise<boolean>
  onSubmitReview: (requestId: string, rating: number, comment: string) => Promise<ReviewSubmitResult>
}) {
  if (!request) {
    return (
      <main className="mx-auto w-full max-w-2xl px-3 py-5 sm:px-6 sm:py-8">
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            No active rental request
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Submit a rental request to track its status here.
          </p>
          <Button className="mt-4" onClick={onBackToItems}>
            Browse items
          </Button>
        </div>
      </main>
    )
}

function formatReturnDate(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "medium",
  }).format(new Date(value))
}

function MessageComposer({ onSend }: { onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("")
  const [isSending, setIsSending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const message = text.trim()
    if (!message || isSending) return
    setIsSending(true)
    try {
      if (await onSend(message)) setText("")
    } finally {
      setIsSending(false)
    }
  }
  return (
    <form onSubmit={submit} className="mt-3 flex gap-2">
      <label htmlFor="message" className="sr-only">Message</label>
      <input
        id="message"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
            event.preventDefault()
          }
        }}
        placeholder="Write a message..."
        className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      />
      <Button type="submit" variant="outline" disabled={!text.trim() || isSending} aria-busy={isSending}>
        {isSending ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : null}
        {isSending ? "Sending..." : "Send"}
      </Button>
    </form>
  )
}

  const approved = request.status === "Approved"
  const returned = request.status === "Returned"
  const completed = request.status === "Completed"
  const declined = request.status === "Declined"
  const canMessage = !declined && !completed

  return (
    <main className="mx-auto w-full max-w-2xl px-3 py-5 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-bold text-foreground">Dress rental status</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Track the status of your rental request.
      </p>

      {justSubmitted ? (
        <p
          role="status"
          className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-700"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            strokeWidth={2}
            className="size-4"
          >
            <path
              d="m5 13 4 4L19 7"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Rental request submitted successfully.
        </p>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div
          className={`px-4 py-6 text-center sm:px-6 sm:py-8 ${
            returned
              ? "bg-sky-500/10"
              : approved || completed
                ? "bg-emerald-500/10"
                : declined
                  ? "bg-destructive/10"
                  : "bg-amber-500/10"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Current status
          </p>
          <p
            className={`mt-2 break-words text-2xl font-extrabold tracking-tight sm:text-4xl ${
              returned
                ? "text-sky-700"
                : approved || completed
                  ? "text-emerald-700"
                  : declined
                    ? "text-destructive"
                    : "text-amber-700"
            }`}
          >
            {request.status.toUpperCase()}
          </p>
          <div className="mt-3 flex justify-center">
            <StatusBadge status={request.status} />
          </div>
        </div>

        <dl className="divide-y divide-border">
          <div className="flex min-w-0 flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <dt className="text-muted-foreground">Dress</dt>
            <dd className="break-words font-semibold text-foreground">
              {request.itemName}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <dt className="text-muted-foreground">Store</dt>
            <dd className="break-words font-medium text-foreground">{request.store}</dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <dt className="text-muted-foreground">Rental period</dt>
            <dd className="break-words font-medium text-foreground">
              {formatDateRange(request.startDate, request.endDate)}
            </dd>
          </div>
        </dl>
      </div>

      {returned ? (
        <section className="mt-4 rounded-xl border border-sky-500/20 bg-sky-500/5 px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Return recorded · awaiting shop confirmation</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            The store recorded the item as returned {request.returnedAt ? formatReturnDate(request.returnedAt) : "today"}. They&apos;ll confirm its condition before closing the rental.
          </p>
        </section>
      ) : null}

      {completed ? (
        <section className="mt-4 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Rental completed</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Your completed rental is saved in your history.
          </p>
          {request.itemReviewSubmitted ? (
            <p role="status" className="mt-3 text-xs font-medium text-primary">Your item review has been submitted.</p>
          ) : (
            <RentalReviewForm
              requestId={request.id}
              title="Review this dress"
              description="Share a helpful, honest note for the next renter."
              submitLabel="Submit item review"
              onSubmit={(rating, comment) => onSubmitReview(request.id, rating, comment)}
            />
          )}
        </section>
      ) : null}

      <section className="mt-6 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-card-foreground">Message the store owner</h2>
        <div className="mt-3 space-y-2">
          {request.messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ask about pickup, equipment details, or your rental dates.</p>
          ) : request.messages.map((message) => (
            <div key={message.id} className={`min-w-0 rounded-lg px-3 py-2 text-sm ${message.sender === "renter" ? "mr-6 bg-primary/10" : "ml-6 bg-muted"}`}>
              <p className="break-words font-medium text-foreground">{message.senderName}</p>
              <p className="break-words text-foreground">{message.text}</p>
            </div>
          ))}
        </div>
        {canMessage ? <MessageComposer onSend={onSendMessage} /> : null}
      </section>

      {request.status === "Pending Approval" ? (
        <p className="mt-4 text-center text-sm text-muted-foreground">
          Waiting for the shop owner to review your request.
        </p>
      ) : null}

      <div className="mt-6 flex justify-center">
        <Button variant="outline" onClick={onBackToItems}>
          {justSubmitted ? "Browse more items" : "Back to rentals"}
        </Button>
      </div>
    </main>
  )
}
