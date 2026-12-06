CREATE TABLE IF NOT EXISTS user_profiles (
  user_id text PRIMARY KEY,
  account_type text NOT NULL,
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
  status text NOT NULL DEFAULT 'Pending Approval',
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
  sender_role text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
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
  price_per_day integer NOT NULL,
  inventory_count integer NOT NULL DEFAULT 1,
  availability text NOT NULL DEFAULT 'Available',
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
  review_type text NOT NULL,
  rating integer NOT NULL,
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  related_request_id text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
