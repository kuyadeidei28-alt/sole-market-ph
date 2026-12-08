-- Add shoe condition and up to two optional selling tags to product listings.
-- Existing listings remain valid; new submissions require shoe_condition in the application.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS shoe_condition text,
  ADD COLUMN IF NOT EXISTS selling_tags text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_shoe_condition_allowed,
  ADD CONSTRAINT products_shoe_condition_allowed
    CHECK (shoe_condition IS NULL OR shoe_condition IN (
      'Deadstock', 'Brand New', 'Like New', 'Mint Condition',
      'Excellent Condition', 'Good Condition', 'Used / Pre-owned',
      'B-Grade', 'Display Pair'
    ));

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_selling_tags_allowed,
  ADD CONSTRAINT products_selling_tags_allowed
    CHECK (
      cardinality(selling_tags) <= 2
      AND selling_tags <@ ARRAY['Steal Deal', 'Below SRP', 'No Box', 'OG All', 'Sale', 'Clearance']::text[]
    );
