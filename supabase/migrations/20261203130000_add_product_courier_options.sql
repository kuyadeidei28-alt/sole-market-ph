-- Add seller-selected courier options to marketplace products.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS courier_options text[] NOT NULL DEFAULT '{}'::text[];

COMMENT ON COLUMN public.products.courier_options IS
  'Seller-selected delivery couriers displayed on public marketplace listings.';
