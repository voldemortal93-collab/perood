CREATE TABLE IF NOT EXISTS user_profiles (
  user_id text PRIMARY KEY,
  account_type text NOT NULL CONSTRAINT user_profiles_account_type_check CHECK (account_type IN ('individual', 'owner')),
  phone text NOT NULL,
  address text,
  store_name text,
  store_address text,
  store_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rental_requests (
  id text PRIMARY KEY,
  renter_user_id text NOT NULL,
  owner_user_id text NOT NULL,
  item_id text NOT NULL,
  item_name text NOT NULL,
  store_name text NOT NULL,
  customer_name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'Pending Approval' CONSTRAINT rental_requests_status_check CHECK (status IN ('Pending Approval', 'Approved', 'Declined', 'Returned', 'Completed')),
  CONSTRAINT rental_requests_dates_valid CHECK (end_date >= start_date),
  created_at timestamptz NOT NULL DEFAULT now(),
  returned_at timestamptz,
  completed_at timestamptz,
  owner_archived_at timestamptz,
  owner_deleted_at timestamptz,
  renter_chat_archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS rental_messages (
  id text PRIMARY KEY,
  request_id text NOT NULL,
  sender_user_id text NOT NULL,
  sender_name text NOT NULL,
  sender_role text NOT NULL CONSTRAINT rental_messages_sender_role_check CHECK (sender_role IN ('renter', 'owner')),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rental_messages_request_id_fkey
    FOREIGN KEY (request_id) REFERENCES rental_requests(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS store_items (
  id text PRIMARY KEY,
  owner_user_id text NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  store_name text NOT NULL,
  store_location text NOT NULL,
  store_owner_name text NOT NULL,
  image_pathname text NOT NULL,
  video_pathname text,
  price_per_day integer NOT NULL CONSTRAINT store_items_price_per_day_check CHECK (price_per_day BETWEEN 50 AND 1000000),
  inventory_count integer NOT NULL DEFAULT 1 CONSTRAINT store_items_inventory_count_check CHECK (inventory_count BETWEEN 0 AND 1000),
  availability text NOT NULL DEFAULT 'Available' CONSTRAINT store_items_availability_check CHECK (availability IN ('Available', 'Unavailable')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rental_reviews (
  id text PRIMARY KEY,
  request_id text NOT NULL,
  item_id text NOT NULL,
  reviewer_user_id text NOT NULL,
  reviewer_name text NOT NULL,
  target_user_id text,
  review_type text NOT NULL CONSTRAINT rental_reviews_review_type_check CHECK (review_type IN ('item', 'renter')),
  rating integer NOT NULL CONSTRAINT rental_reviews_rating_check CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rental_reviews_request_id_fkey
    FOREIGN KEY (request_id) REFERENCES rental_requests(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS notifications (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  type text NOT NULL CONSTRAINT notifications_type_check CHECK (type IN ('rental_due', 'message', 'rental_completed', 'rental_request', 'rental_status')),
  title text NOT NULL,
  message text NOT NULL,
  related_request_id text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS store_items_owner_user_id_idx ON store_items (owner_user_id);
CREATE INDEX IF NOT EXISTS rental_requests_owner_user_id_idx ON rental_requests (owner_user_id);
CREATE INDEX IF NOT EXISTS rental_requests_renter_user_id_idx ON rental_requests (renter_user_id);
CREATE INDEX IF NOT EXISTS rental_requests_item_id_dates_idx ON rental_requests (item_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS rental_requests_status_dates_idx ON rental_requests (status, start_date, end_date);
CREATE INDEX IF NOT EXISTS rental_messages_request_id_created_at_idx ON rental_messages (request_id, created_at);
CREATE INDEX IF NOT EXISTS rental_reviews_request_id_idx ON rental_reviews (request_id);
CREATE UNIQUE INDEX IF NOT EXISTS rental_reviews_one_per_reviewer_idx
  ON rental_reviews (request_id, reviewer_user_id, review_type);
CREATE INDEX IF NOT EXISTS notifications_user_id_created_at_idx ON notifications (user_id, created_at);
