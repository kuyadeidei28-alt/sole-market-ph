-- SOLE MARKET PH: Pre-Order ETA and admin moderation fields.
-- listing_type already exists from the marketplace media migration.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS estimated_arrival date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.products'::regclass
      AND conname = 'products_preorder_eta_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_preorder_eta_check
      CHECK (
        (listing_type = 'on_hand' AND estimated_arrival IS NULL)
        OR
        (listing_type = 'pre_order' AND estimated_arrival IS NOT NULL)
      );
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_list_pending_products();

CREATE FUNCTION public.admin_list_pending_products()
RETURNS TABLE (
  id uuid,
  seller_id uuid,
  title text,
  brand text,
  category text,
  size text,
  price numeric,
  description text,
  messenger_url text,
  seller_name text,
  image_url text,
  listing_type text,
  estimated_arrival date,
  status text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_sole_market_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    p.id, p.seller_id, p.title, p.brand, p.category, p.size,
    p.price, p.description, p.messenger_url, p.seller_name,
    p.image_url, p.listing_type, p.estimated_arrival, p.status, p.created_at
  FROM public.products p
  WHERE p.status = 'pending'
  ORDER BY p.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_pending_products() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_pending_products() TO authenticated;
