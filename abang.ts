export type AccountType = "individual" | "owner"

export interface AccountProfileInput {
  accountType: AccountType
  phone: string
  address: string
  storeName: string
  storeAddress: string
  storeDescription: string
}

export type Availability = "Available" | "Unavailable"

export type RentalStatus = "Pending Approval" | "Approved" | "Returned" | "Declined" | "Completed"

export type ReviewType = "item" | "renter"

export interface RentalReview {
  id: string
  requestId: string
  itemId: string
  reviewType: ReviewType
  reviewerName: string
  rating: number
  comment: string
  createdAt: string
  itemName?: string
  storeName?: string
}

export type MessageSender = "renter" | "owner"

export interface RentalMessage {
  id: string
  sender: MessageSender
  senderName: string
  text: string
  sentAt: string
}

export type Screen =
  | "sign-in"
  | "search"
  | "search-results"
  | "details"
  | "rentals"
  | "chat"
  | "profile"
  | "ratings-history"
  | "owner-requests"
  | "owner-items"
  | "status"

export type SearchMode = "items" | "stores"

export interface Item {
  id: string
  name: string
  description: string
  category: string
  store: string
  storeOwner: string
  storeLocation: string
  inventoryCount: number
  availability: Availability
  image: string
  /** Rental price per day, in Philippine pesos. */
  pricePerDay: number
  reviews: RentalReview[]
}

export interface RentalRequest {
  id: string
  itemId: string
  itemName: string
  store: string
  customerName: string
  startDate: string
  endDate: string
  status: RentalStatus
  returnedAt: string | null
  ownerArchived: boolean
  chatArchived: boolean
  renterRatingAverage: number
  renterRatingCount: number
  itemReviewSubmitted: boolean
  renterReviewSubmitted: boolean
  messages: RentalMessage[]
}

export interface ShopRatingSummary {
  average: number
  count: number
}

export interface RentalOverview {
  requests: RentalRequest[]
  notifications: Notification[]
  receivedReviews: RentalReview[]
  shopRating?: ShopRatingSummary
}

export interface Notification {
  id: string
  type: "rental_due" | "message" | "rental_completed" | "rental_request" | "rental_status"
  title: string
  message: string
  relatedRequestId?: string
  read: boolean
  createdAt: string
}

export interface SampleUser {
  name: string
  org?: string
  email: string
  type: AccountType
  phone?: string
  address?: string
  storeDescription?: string
}

export const SAMPLE_USERS: Record<AccountType, SampleUser> = {
  individual: {
    name: "Maria Santos",
    email: "maria.santos@abang-sample.app",
    type: "individual",
  },
  owner: {
    name: "Carlo Reyes",
    org: "Aurelia Dress Studio",
    email: "carlo.reyes@abang-sample.app",
    type: "owner",
  },
}

export const ITEMS: Item[] = [
  {
    id: "champagne-satin-midi",
    name: "Champagne Satin Midi",
    description: "A softly draped satin dress for celebrations, dinners, and special dates.",
    category: "Midi",
    store: "Aurelia Dress Studio",
    storeOwner: "Carlo Reyes",
    storeLocation: "Makati City",
    inventoryCount: 1,
    availability: "Available",
    image: "/items/champagne-satin-midi.png",
    pricePerDay: 850,
    reviews: [],
  },
  {
    id: "garden-floral-midi",
    name: "Garden Floral Midi",
    description: "A romantic floral look made for garden parties and wedding guests.",
    category: "Wedding guest",
    store: "Aurelia Dress Studio",
    storeOwner: "Carlo Reyes",
    storeLocation: "Makati City",
    inventoryCount: 1,
    availability: "Available",
    image: "/items/garden-floral-midi.png",
    pricePerDay: 700,
    reviews: [],
  },
  {
    id: "terracotta-chiffon-gown",
    name: "Terracotta Chiffon Gown",
    description: "An airy floor-length gown with graceful movement for evening occasions.",
    category: "Evening",
    store: "Aurelia Dress Studio",
    storeOwner: "Carlo Reyes",
    storeLocation: "Makati City",
    inventoryCount: 1,
    availability: "Available",
    image: "/items/terracotta-chiffon-gown.png",
    pricePerDay: 1_200,
    reviews: [],
  },
  {
    id: "emerald-velvet-gown",
    name: "Emerald Velvet Gown",
    description: "A timeless velvet silhouette for formal dinners and black-tie events.",
    category: "Formal",
    store: "Aurelia Dress Studio",
    storeOwner: "Carlo Reyes",
    storeLocation: "Makati City",
    inventoryCount: 1,
    availability: "Available",
    image: "/items/emerald-velvet-gown.png",
    pricePerDay: 1_500,
    reviews: [],
  },
]

export function getItemAvailability(item: Pick<Item, "availability" | "inventoryCount">): Availability {
  return item.availability === "Available" && item.inventoryCount > 0 ? "Available" : "Unavailable"
}

export function formatPrice(amount: number): string {
  const value = new Intl.NumberFormat("en-PH", {
    maximumFractionDigits: 0,
  }).format(amount)
  return `PHP ${value}`
}

/** Number of rental days, inclusive of both start and end date. */
export function rentalDays(start: string, end: string): number {
  if (!start || !end) return 0
  const s = new Date(start + "T00:00:00")
  const e = new Date(end + "T00:00:00")
  const diff = Math.round((e.getTime() - s.getTime()) / 86_400_000)
  return diff >= 0 ? diff + 1 : 0
}

export function formatDateRange(start: string, end: string): string {
  if (!start || !end) return ""
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }
  const s = new Date(start + "T00:00:00")
  const e = new Date(end + "T00:00:00")
  const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()
  const startStr = s.toLocaleDateString("en-US", opts)
  const endStr = sameMonth
    ? `${e.getDate()}, ${e.getFullYear()}`
    : e.toLocaleDateString("en-US", { ...opts, year: "numeric" })
  return `${startStr}–${endStr}`
}
