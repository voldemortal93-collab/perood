"use client"

import { useEffect, useRef, useState } from "react"
import { Archive, ArchiveRestore, LoaderCircle, Star, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { NotificationCenter } from "./notification-center"
import { StatusBadge } from "./ui"
import { RentalReviewForm } from "./rental-review-form"
import { formatDateRange, type Notification, type RentalRequest } from "@/lib/abang"

type ReviewSubmitResult = { success: true } | { success: false; error: string }

export function OwnerScreen({
  requests,
  onApprove,
  onDecline,
  onMarkReturned,
  onComplete,
  onUpdateCompletedRental,
  onSubmitReview,
  onSendMessage,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}: {
  requests: RentalRequest[]
  notifications: Notification[]
  onMarkNotificationRead: (id: string) => void | Promise<void>
  onMarkAllNotificationsRead: () => void | Promise<void>
  onApprove: (id: string) => Promise<boolean>
  onDecline: (id: string) => Promise<boolean>
  onMarkReturned: (id: string) => Promise<boolean>
  onComplete: (id: string) => Promise<boolean>
  onUpdateCompletedRental: (id: string, action: "archive" | "restore" | "delete") => Promise<boolean>
  onSubmitReview: (requestId: string, rating: number, comment: string) => Promise<ReviewSubmitResult>
  onSendMessage: (id: string, text: string) => Promise<boolean>
}) {
  const [confirmation, setConfirmation] = useState<{ kind: "return" | "complete" | "delete"; request: RentalRequest } | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [pendingStatusId, setPendingStatusId] = useState<string | null>(null)
  const [pendingHistoryId, setPendingHistoryId] = useState<string | null>(null)
  const confirmationDialogRef = useRef<HTMLDialogElement>(null)
  const activeRequests = requests.filter((request) => !request.ownerArchived)
  const archivedRequests = requests.filter((request) => request.ownerArchived && request.status === "Completed")
  const visibleRequests = requests.filter((request) => request.ownerArchived === showArchived)
  const pendingCount = activeRequests.filter((request) => request.status === "Pending Approval").length

  useEffect(() => {
    const dialog = confirmationDialogRef.current
    if (!dialog) return
    if (confirmation && !dialog.open) dialog.showModal()
    if (!confirmation && dialog.open) dialog.close()
  }, [confirmation])

  async function confirmRequestAction() {
    if (!confirmation || isConfirming) return
    setIsConfirming(true)
    const completed = confirmation.kind === "return"
      ? await onMarkReturned(confirmation.request.id)
      : confirmation.kind === "complete"
        ? await onComplete(confirmation.request.id)
        : await onUpdateCompletedRental(confirmation.request.id, "delete")
    setIsConfirming(false)
    if (completed) confirmationDialogRef.current?.close()
  }

  async function updateRequestStatus(requestId: string, decision: "approve" | "decline") {
    if (pendingStatusId) return
    setPendingStatusId(requestId)
    try {
      await (decision === "approve" ? onApprove(requestId) : onDecline(requestId))
    } finally {
      setPendingStatusId(null)
    }
  }

  async function updateCompletedHistory(requestId: string, action: "archive" | "restore") {
    if (pendingHistoryId) return
    setPendingHistoryId(requestId)
    try {
      await onUpdateCompletedRental(requestId, action)
    } finally {
      setPendingHistoryId(null)
    }
  }

  function closeOnBackdrop(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) confirmationDialogRef.current?.close()
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-3 py-5 sm:px-6 sm:py-8">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3 sm:mb-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold leading-tight tracking-tight text-foreground sm:text-2xl">
            Rental requests
          </h1>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground sm:text-sm">
            {showArchived ? "Completed rentals you have archived." : "Review and approve incoming dress rental requests."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <NotificationCenter
            notifications={notifications}
            onMarkRead={onMarkNotificationRead}
            onMarkAllRead={onMarkAllNotificationsRead}
          />
          {!showArchived ? (
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary sm:px-3 sm:text-sm">
              {pendingCount} pending
            </span>
          ) : null}
        </div>
      </header>

      <div className="mb-4 flex gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Rental history view">
        {[{ archived: false, label: "Active" }, { archived: true, label: "Archived" }].map((view) => (
          <button
            key={view.label}
            type="button"
            aria-pressed={showArchived === view.archived}
            onClick={() => setShowArchived(view.archived)}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
              showArchived === view.archived ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {view.label} <span className="opacity-70">({view.archived ? archivedRequests.length : activeRequests.length})</span>
          </button>
        ))}
      </div>

      {visibleRequests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            {showArchived ? "No archived rentals" : requests.length === 0 ? "No rental requests yet" : "No active rentals"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {showArchived
              ? "Completed rentals you archive will appear here."
              : requests.length === 0
                ? "Requests submitted by customers will appear here."
                : "Archived completed rentals are kept out of the active list."}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {visibleRequests.map((req) => (
            <li
              key={req.id}
              className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words font-semibold text-card-foreground">
                    {req.itemName}
                  </h2>
                  <p className="text-sm text-muted-foreground">{req.store}</p>
                </div>
                <StatusBadge status={req.status} />
              </div>

              <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-muted/60 px-3 py-2 sm:block sm:space-y-0.5">
                  <dt className="text-muted-foreground">Customer</dt>
                  <dd className="break-words font-medium text-foreground">
                    {req.customerName}
                  </dd>
                </div>
                <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-muted/60 px-3 py-2 sm:block sm:space-y-0.5">
                  <dt className="text-muted-foreground">Renter rating</dt>
                  <dd className="flex items-center gap-1.5 break-words font-medium text-foreground">
                    {req.renterRatingCount ? (
                      <>
                        <Star aria-hidden="true" className="size-3.5 fill-amber-500 text-amber-500" />
                        <span>{req.renterRatingAverage.toFixed(1)}</span>
                        <span className="text-muted-foreground">({req.renterRatingCount} {req.renterRatingCount === 1 ? "rating" : "ratings"})</span>
                      </>
                    ) : "No ratings yet"}
                  </dd>
                </div>
                <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-muted/60 px-3 py-2 sm:block sm:space-y-0.5">
                  <dt className="text-muted-foreground">Rental period</dt>
                  <dd className="break-words font-medium text-foreground">
                    {formatDateRange(req.startDate, req.endDate)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 rounded-xl border border-border bg-background/60 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Messages with renter
                </p>
                <div className="mt-2 space-y-2">
                  {req.messages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Ask a question before approving.</p>
                  ) : req.messages.map((message) => (
                    <div key={message.id} className={`min-w-0 rounded-lg px-3 py-2 text-sm ${message.sender === "owner" ? "ml-6 bg-primary/10" : "mr-6 bg-muted"}`}>
                      <p className="break-words font-medium text-foreground">{message.senderName}</p>
                      <p className="break-words text-foreground">{message.text}</p>
                    </div>
                  ))}
                </div>
                {req.status !== "Declined" && req.status !== "Completed" ? (
                  <MessageComposer requestId={req.id} onSend={(text) => onSendMessage(req.id, text)} />
                ) : null}
              </div>

              {req.status === "Pending Approval" ? (
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button
                    size="lg"
                    className="sm:flex-1"
                    onClick={() => void updateRequestStatus(req.id, "approve")}
                    disabled={pendingStatusId !== null || req.messages.length === 0}
                    aria-busy={pendingStatusId === req.id}
                    title={
                      req.messages.length === 0
                        ? "Send or receive a message before approving"
                        : undefined
                    }
                  >
                    {pendingStatusId === req.id ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : null}
                    {pendingStatusId === req.id ? "Approving..." : req.messages.length === 0 ? "Message renter first" : "Approve"}
                  </Button>
                  <Button
                    size="lg"
                    variant="destructive"
                    className="sm:flex-1"
                    onClick={() => void updateRequestStatus(req.id, "decline")}
                    disabled={pendingStatusId !== null}
                    aria-busy={pendingStatusId === req.id}
                  >
                    {pendingStatusId === req.id ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : null}
                    {pendingStatusId === req.id ? "Declining..." : "Decline"}
                  </Button>
                </div>
              ) : req.status === "Approved" ? (
                <div className="mt-4 rounded-xl bg-secondary/60 p-3">
                  <p className="text-xs font-semibold text-foreground">Rental is active</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    When the dress is physically back, record its return date. You&apos;ll confirm the item condition before the rental is completed.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => setConfirmation({ kind: "return", request: req })}
                  >
                    Record item return
                  </Button>
                </div>
              ) : req.status === "Returned" ? (
                <div className="mt-4 rounded-xl border border-sky-500/20 bg-sky-500/5 p-3">
                  <p className="text-xs font-semibold text-foreground">Return recorded</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    Returned {req.returnedAt ? formatReturnDate(req.returnedAt) : "today"}. Confirm the dress condition to finish this rental.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => setConfirmation({ kind: "complete", request: req })}
                  >
                    Confirm condition &amp; complete
                  </Button>
                </div>
              ) : req.status === "Completed" ? (
                <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
                  <p className="text-xs font-semibold text-foreground">Rental completed</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    Review the renter to share feedback with other shop owners.
                  </p>
                  {req.renterReviewSubmitted ? (
                    <p role="status" className="mt-3 text-xs font-medium text-primary">Renter review submitted.</p>
                  ) : (
                    <RentalReviewForm
                      requestId={req.id}
                      title="Rate this renter"
                      description="Your feedback helps other store owners make informed decisions."
                      submitLabel="Submit renter rating"
                      onSubmit={(rating, comment) => onSubmitReview(req.id, rating, comment)}
                    />
                  )}
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      className="sm:flex-1"
                      onClick={() => void updateCompletedHistory(req.id, showArchived ? "restore" : "archive")}
                      disabled={pendingHistoryId !== null}
                      aria-busy={pendingHistoryId === req.id}
                    >
                      {pendingHistoryId === req.id ? (
                        <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" />
                      ) : showArchived ? (
                        <ArchiveRestore data-icon="inline-start" aria-hidden="true" />
                      ) : (
                        <Archive data-icon="inline-start" aria-hidden="true" />
                      )}
                      {pendingHistoryId === req.id ? "Updating..." : showArchived ? "Restore rental" : "Archive rental"}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      className="sm:flex-1"
                      onClick={() => setConfirmation({ kind: "delete", request: req })}
                      disabled={pendingHistoryId !== null}
                    >
                      <Trash2 data-icon="inline-start" aria-hidden="true" />
                      Delete from my history
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">This request was declined.</p>
              )}
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={confirmationDialogRef}
        aria-labelledby="rental-confirmation-title"
        aria-describedby="rental-confirmation-description"
        onClick={closeOnBackdrop}
        onCancel={() => setConfirmation(null)}
        onClose={() => setConfirmation(null)}
        className="m-auto w-[min(26rem,calc(100vw-24px))] rounded-2xl border border-border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/55"
      >
        {confirmation ? (
          <div className="p-4 sm:p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {confirmation.kind === "return"
                ? "Return step 1 of 2"
                : confirmation.kind === "complete"
                  ? "Return step 2 of 2"
                  : "History cleanup"}
            </p>
            <h2 id="rental-confirmation-title" className="mt-1 text-lg font-semibold tracking-tight">
              {confirmation.kind === "return"
                ? "Record this item as returned?"
                : confirmation.kind === "complete"
                  ? "Complete this rental?"
                  : "Delete this rental from your history?"}
            </h2>
            <p id="rental-confirmation-description" className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {confirmation.kind === "return"
                ? `Confirm that ${confirmation.request.itemName} is physically back. The return is classified using the agreed end date; you will inspect its condition before completion.`
                : confirmation.kind === "complete"
                  ? `Confirm that ${confirmation.request.itemName} has been inspected and the return is accepted. This cannot be undone.`
                  : `This removes ${confirmation.request.itemName} from your shop history only. The customer's rental record, messages, and feedback remain intact.`}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => confirmationDialogRef.current?.close()} disabled={isConfirming}>
                Cancel
              </Button>
              <Button type="button" className="w-full sm:w-auto" onClick={() => void confirmRequestAction()} disabled={isConfirming}>
                {isConfirming ? (
                  <>
                    <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" />
                    Saving...
                  </>
                ) : confirmation.kind === "return"
                  ? "Confirm item returned"
                  : confirmation.kind === "complete"
                    ? "Confirm and complete"
                    : "Delete from my history"}
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </main>
  )
}

function formatReturnDate(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "medium",
  }).format(new Date(value))
}

function MessageComposer({
  requestId,
  onSend,
}: {
  requestId: string
  onSend: (text: string) => Promise<boolean>
}) {
  const [text, setText] = useState("")
  const [isSending, setIsSending] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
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
      <label htmlFor={`owner-message-${requestId}`} className="sr-only">Message</label>
      <input
        id={`owner-message-${requestId}`}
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
