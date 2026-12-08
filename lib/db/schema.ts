import { sql } from "drizzle-orm"
import { boolean, check, date, foreignKey, index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core"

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
}, (table) => [
  check("user_profiles_account_type_check", sql`${table.accountType} IN ('individual', 'owner')`),
])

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
}, (table) => [
  index("rental_requests_owner_user_id_idx").on(table.ownerUserId),
  index("rental_requests_renter_user_id_idx").on(table.renterUserId),
  index("rental_requests_item_id_dates_idx").on(table.itemId, table.startDate, table.endDate),
  index("rental_requests_status_dates_idx").on(table.status, table.startDate, table.endDate),
  check("rental_requests_status_check", sql`${table.status} IN ('Pending Approval', 'Approved', 'Declined', 'Returned', 'Completed')`),
  check("rental_requests_dates_valid", sql`${table.endDate} >= ${table.startDate}`),
])

export const rentalMessages = pgTable("rental_messages", {
  id: text("id").primaryKey(),
  requestId: text("request_id").notNull(),
  senderUserId: text("sender_user_id").notNull(),
  senderName: text("sender_name").notNull(),
  senderRole: text("sender_role", { enum: ["renter", "owner"] }).notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("rental_messages_request_id_created_at_idx").on(table.requestId, table.createdAt),
  foreignKey({
    columns: [table.requestId],
    foreignColumns: [rentalRequests.id],
    name: "rental_messages_request_id_fkey",
  }).onDelete("restrict"),
  check("rental_messages_sender_role_check", sql`${table.senderRole} IN ('renter', 'owner')`),
])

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
}, (table) => [
  index("store_items_owner_user_id_idx").on(table.ownerUserId),
  check("store_items_inventory_count_check", sql`${table.inventoryCount} BETWEEN 0 AND 1000`),
  check("store_items_price_per_day_check", sql`${table.pricePerDay} BETWEEN 50 AND 1000000`),
  check("store_items_availability_check", sql`${table.availability} IN ('Available', 'Unavailable')`),
])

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
}, (table) => [
  index("rental_reviews_request_id_idx").on(table.requestId),
  uniqueIndex("rental_reviews_one_per_reviewer_idx").on(table.requestId, table.reviewerUserId, table.reviewType),
  foreignKey({
    columns: [table.requestId],
    foreignColumns: [rentalRequests.id],
    name: "rental_reviews_request_id_fkey",
  }).onDelete("restrict"),
  check("rental_reviews_rating_check", sql`${table.rating} BETWEEN 1 AND 5`),
  check("rental_reviews_review_type_check", sql`${table.reviewType} IN ('item', 'renter')`),
])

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
}, (table) => [
  index("notifications_user_id_created_at_idx").on(table.userId, table.createdAt),
  check("notifications_type_check", sql`${table.type} IN ('rental_due', 'message', 'rental_completed', 'rental_request', 'rental_status')`),
])
