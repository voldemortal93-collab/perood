"use client"

import { useRef, type MouseEvent } from "react"
import {
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  MessageCircle,
  X,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Notification } from "@/lib/abang"

const notificationIcons: Record<Notification["type"], LucideIcon> = {
  rental_due: Clock,
  message: MessageCircle,
  rental_completed: CheckCircle2,
  rental_request: ClipboardList,
  rental_status: ClipboardList,
}

function formatTimestamp(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Just now"
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date)
}

export function NotificationCenter({
  notifications,
  onMarkRead,
  onMarkAllRead,
}: {
  notifications: Notification[]
  onMarkRead: (id: string) => void | Promise<void>
  onMarkAllRead: () => void | Promise<void>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const unreadCount = notifications.filter((notification) => !notification.read).length

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) event.currentTarget.close()
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        className="relative grid size-9 shrink-0 place-items-center rounded-full text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Bell aria-hidden="true" className="size-[21px]" strokeWidth={1.7} />
        {unreadCount > 0 ? (
          <span aria-hidden="true" className="absolute right-0.5 top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[8px] font-bold text-accent-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="notifications-title"
        onClick={closeOnBackdrop}
        className="m-auto max-h-[90dvh] w-[min(28rem,calc(100vw-24px))] overflow-hidden rounded-[24px] border border-border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/55"
      >
        <div className="flex max-h-[90dvh] flex-col">
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-2 border-b border-border px-4 py-4 sm:flex sm:justify-between sm:gap-4 sm:px-5">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Your activity</p>
              <h2 id="notifications-title" className="mt-1 text-lg font-semibold tracking-tight">Notifications</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}` : "You're all caught up."}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {unreadCount > 0 ? (
                <Button type="button" variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={onMarkAllRead}>
                  <CheckCheck data-icon="inline-start" />
                  Mark all read
                </Button>
              ) : null}
              <Button type="button" variant="ghost" size="icon" aria-label="Close notifications" onClick={() => dialogRef.current?.close()}>
                <X />
              </Button>
            </div>
            {unreadCount > 0 ? (
              <Button type="button" variant="outline" size="sm" className="col-span-2 w-full sm:hidden" onClick={onMarkAllRead}>
                <CheckCheck data-icon="inline-start" />
                Mark all read
              </Button>
            ) : null}
          </header>

          <div className="overflow-y-auto p-2.5 sm:p-3">
            {notifications.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border px-5 py-10 text-center">
                <span className="mx-auto grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
                  <Bell aria-hidden="true" className="size-5" />
                </span>
                <p className="mt-3 text-sm font-semibold">No notifications yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Rental reminders, messages, and completion updates will appear here.</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {notifications.map((notification) => {
                  const Icon = notificationIcons[notification.type]
                  return (
                    <li
                      key={notification.id}
                      className={`flex gap-3 rounded-2xl border px-3 py-3 ${notification.read ? "border-border bg-card" : "border-primary/20 bg-primary/[0.04]"}`}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-foreground">
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-foreground">{notification.title}</p>
                          {!notification.read ? <span aria-label="Unread" className="mt-1 size-2 shrink-0 rounded-full bg-accent" /> : null}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{notification.message}</p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <time className="text-[10px] text-muted-foreground" dateTime={notification.createdAt}>
                            {formatTimestamp(notification.createdAt)}
                          </time>
                          {!notification.read ? (
                            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-[10px]" onClick={() => onMarkRead(notification.id)}>
                              <Check data-icon="inline-start" />
                              Mark read
                            </Button>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">Read</span>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}
