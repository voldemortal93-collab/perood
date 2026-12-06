import { boolean, date, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core"

export const userProfiles = pgTable("user_profiles", {
  userId: text("user_id").primaryKey(),
  accountType: text("account_type", { enum: ["individual", "owner"] }).notNull(),
  phone: text("phone").notNull(),
  address: text("address"),
  storeName: text("store_name"),
  storeAddress: text("store_address"),
  storeDescription: text("store_description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const rentalRequests = pgTable("rental_requests", {
  id: text("id").primaryKey(),
  renterUserId: text("renter_user_id").notNull(),
  ownerUserId: text("owner_user_id").notNull(),
  itemId: text("item_id").notNull(),
  itemName: text("item_name").notNull(),
  storeName: text("store_name").notNull(),
  customerName: text("customer_name").notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  status: text("status", { enum: ["Pending Approval", "Approved", "Returned", "Declined", "Completed"] })
    .notNull()
    .default("Pending Approval"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  returnedAt: timestamp("returned_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  ownerArchivedAt: timestamp("owner_archived_at", { withTimezone: true }),
  ownerDeletedAt: timestamp("owner_deleted_at", { withTimezone: true }),
  renterChatArchivedAt: timestamp("renter_chat_archived_at", { withTimezone: true }),
})

export const rentalMessages = pgTable("rental_messages", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull(),
  senderUserId: text("sender_user_id").notNull(),
  senderName: text("sender_name").notNull(),
  senderRole: text("sender_role", { enum: ["renter", "owner"] }).notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const storeItems = pgTable("store_items", {
  id: text("id").primaryKey(),
  ownerUserId: text("owner_user_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  storeName: text("store_name").notNull(),
  storeLocation: text("store_location").notNull(),
  storeOwnerName: text("store_owner_name").notNull(),
  imagePathname: text("image_pathname").notNull(),
  videoPathname: text("video_pathname"),
  pricePerDay: integer("price_per_day").notNull(),
  inventoryCount: integer("inventory_count").notNull().default(1),
  availability: text("availability", { enum: ["Available", "Unavailable"] }).notNull().default("Available"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const rentalReviews = pgTable("rental_reviews", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull(),
  itemId: text("item_id").notNull(),
  reviewerUserId: text("reviewer_user_id").notNull(),
  reviewerName: text("reviewer_name").notNull(),
  targetUserId: text("target_user_id"),
  reviewType: text("review_type", { enum: ["item", "renter"] }).notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const notifications = pgTable("notifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  type: text("type", {
    enum: ["rental_due", "message", "rental_completed", "rental_request", "rental_status"],
  }).notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  relatedRequestId: text("related_request_id"),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})
