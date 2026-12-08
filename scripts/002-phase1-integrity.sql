-- Phase 1 integrity migration. Non-destructive: no rows are deleted or rewritten.
-- Check existing data before adding constraints. NOT VALID constraints protect new/updated rows
-- while preserving historical rows that may need a separately approved cleanup.

ALTER TABLE store_items
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS store_items_owner_user_id_idx ON store_items (owner_user_id);
CREATE INDEX IF NOT EXISTS rental_requests_owner_user_id_idx ON rental_requests (owner_user_id);
CREATE INDEX IF NOT EXISTS rental_requests_renter_user_id_idx ON rental_requests (renter_user_id);
CREATE INDEX IF NOT EXISTS rental_requests_item_id_dates_idx ON rental_requests (item_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS rental_requests_status_dates_idx ON rental_requests (status, start_date, end_date);
CREATE INDEX IF NOT EXISTS rental_messages_request_id_created_at_idx ON rental_messages (request_id, created_at);
CREATE INDEX IF NOT EXISTS notifications_user_id_created_at_idx ON notifications (user_id, created_at);
CREATE INDEX IF NOT EXISTS rental_reviews_request_id_idx ON rental_reviews (request_id);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_account_type_check' AND conrelid = 'public.user_profiles'::regclass) THEN
    ALTER TABLE user_profiles ADD CONSTRAINT user_profiles_account_type_check
      CHECK (account_type IN ('individual', 'owner')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_items_inventory_count_check' AND conrelid = 'public.store_items'::regclass) THEN
    ALTER TABLE store_items ADD CONSTRAINT store_items_inventory_count_check
      CHECK (inventory_count BETWEEN 0 AND 1000) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_items_price_per_day_check' AND conrelid = 'public.store_items'::regclass) THEN
    ALTER TABLE store_items ADD CONSTRAINT store_items_price_per_day_check
      CHECK (price_per_day BETWEEN 50 AND 1000000) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_items_availability_check' AND conrelid = 'public.store_items'::regclass) THEN
    ALTER TABLE store_items ADD CONSTRAINT store_items_availability_check
      CHECK (availability IN ('Available', 'Unavailable')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rental_requests_status_check' AND conrelid = 'public.rental_requests'::regclass) THEN
    ALTER TABLE rental_requests ADD CONSTRAINT rental_requests_status_check
      CHECK (status IN ('Pending Approval', 'Approved', 'Declined', 'Returned', 'Completed')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rental_requests_dates_valid' AND conrelid = 'public.rental_requests'::regclass) THEN
    ALTER TABLE rental_requests ADD CONSTRAINT rental_requests_dates_valid
      CHECK (end_date >= start_date) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rental_messages_sender_role_check' AND conrelid = 'public.rental_messages'::regclass) THEN
    ALTER TABLE rental_messages ADD CONSTRAINT rental_messages_sender_role_check
      CHECK (sender_role IN ('renter', 'owner')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rental_reviews_rating_check' AND conrelid = 'public.rental_reviews'::regclass) THEN
    ALTER TABLE rental_reviews ADD CONSTRAINT rental_reviews_rating_check
      CHECK (rating BETWEEN 1 AND 5) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rental_reviews_review_type_check' AND conrelid = 'public.rental_reviews'::regclass) THEN
    ALTER TABLE rental_reviews ADD CONSTRAINT rental_reviews_review_type_check
      CHECK (review_type IN ('item', 'renter')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_type_check' AND conrelid = 'public.notifications'::regclass) THEN
    ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
      CHECK (type IN ('rental_due', 'message', 'rental_completed', 'rental_request', 'rental_status')) NOT VALID;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rental_messages_request_id_fkey' AND conrelid = 'public.rental_messages'::regclass) THEN
    ALTER TABLE rental_messages
      ADD CONSTRAINT rental_messages_request_id_fkey
      FOREIGN KEY (request_id) REFERENCES rental_requests(id) ON DELETE RESTRICT NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rental_reviews_request_id_fkey' AND conrelid = 'public.rental_reviews'::regclass) THEN
    ALTER TABLE rental_reviews
      ADD CONSTRAINT rental_reviews_request_id_fkey
      FOREIGN KEY (request_id) REFERENCES rental_requests(id) ON DELETE RESTRICT NOT VALID;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS rental_reviews_one_per_reviewer_idx
  ON rental_reviews (request_id, reviewer_user_id, review_type);
