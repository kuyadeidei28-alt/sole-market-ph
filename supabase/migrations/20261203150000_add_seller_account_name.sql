ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seller_account_name text;

COMMENT ON COLUMN public.products.seller_account_name IS
  'Public account username or handle captured from the seller account at listing creation; does not store or display the full email address.';
