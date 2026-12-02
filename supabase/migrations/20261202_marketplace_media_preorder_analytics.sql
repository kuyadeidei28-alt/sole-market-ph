-- SOLE MARKET PH: multiple product photos, listing types, and privacy-conscious marketplace analytics.
-- Backward-compatible: existing products keep image_url and default to on_hand.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS listing_type text NOT NULL DEFAULT 'on_hand';

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_listing_type_check;

ALTER TABLE public.products
  ADD CONSTRAINT products_listing_type_check
  CHECK (listing_type IN ('on_hand', 'pre_order'));

CREATE INDEX IF NOT EXISTS products_listing_type_status_created_idx
  ON public.products (listing_type, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  storage_path text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_images_storage_path_unique UNIQUE (storage_path)
);

CREATE INDEX IF NOT EXISTS product_images_product_sort_idx
  ON public.product_images (product_id, sort_order, created_at);

ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public and owners can view product images" ON public.product_images;
CREATE POLICY "Public and owners can view product images"
ON public.product_images FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_images.product_id
      AND (p.status = 'approved' OR p.seller_id = (SELECT auth.uid()) OR public.is_sole_market_admin())
  )
);

DROP POLICY IF EXISTS "Sellers can add images to own products" ON public.product_images;
CREATE POLICY "Sellers can add images to own products"
ON public.product_images FOR INSERT TO authenticated
WITH CHECK (
  seller_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_images.product_id
      AND p.seller_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS "Sellers can delete images from own products" ON public.product_images;
CREATE POLICY "Sellers can delete images from own products"
ON public.product_images FOR DELETE TO authenticated
USING (
  seller_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_images.product_id
      AND p.seller_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS "Sellers can delete own product image files" ON storage.objects;
CREATE POLICY "Sellers can delete own product image files"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

CREATE TABLE IF NOT EXISTS public.marketplace_analytics_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visitor_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('page_view', 'search', 'product_view')),
  page_path text NOT NULL CHECK (char_length(page_path) BETWEEN 1 AND 200),
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  search_term text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT analytics_search_term_length CHECK (search_term IS NULL OR char_length(search_term) <= 120)
);

CREATE INDEX IF NOT EXISTS marketplace_analytics_created_type_idx
  ON public.marketplace_analytics_events (created_at DESC, event_type);

CREATE INDEX IF NOT EXISTS marketplace_analytics_visitor_created_idx
  ON public.marketplace_analytics_events (visitor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS marketplace_analytics_search_term_idx
  ON public.marketplace_analytics_events (search_term)
  WHERE event_type = 'search' AND search_term IS NOT NULL;

ALTER TABLE public.marketplace_analytics_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_analytics_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.log_marketplace_event(
  p_visitor_id uuid,
  p_event_type text,
  p_page_path text DEFAULT '/',
  p_product_id uuid DEFAULT NULL,
  p_search_term text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_term text := NULLIF(left(trim(coalesce(p_search_term, '')), 120), '');
  v_path text := left(trim(coalesce(p_page_path, '/')), 200);
BEGIN
  IF p_visitor_id IS NULL THEN
    RAISE EXCEPTION 'Visitor session is required';
  END IF;

  IF p_event_type NOT IN ('page_view', 'search', 'product_view') THEN
    RAISE EXCEPTION 'Unsupported analytics event';
  END IF;

  IF v_path = '' OR left(v_path, 1) <> '/' THEN
    RAISE EXCEPTION 'Invalid page path';
  END IF;

  IF p_event_type = 'search' AND (v_term IS NULL OR char_length(v_term) < 2) THEN
    RETURN;
  END IF;

  IF p_event_type <> 'search' THEN
    v_term := NULL;
  END IF;

  IF p_event_type = 'product_view' THEN
    IF p_product_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = p_product_id AND p.status = 'approved'
    ) THEN
      RETURN;
    END IF;
  ELSE
    p_product_id := NULL;
  END IF;

  INSERT INTO public.marketplace_analytics_events
    (visitor_id, event_type, page_path, product_id, search_term)
  VALUES
    (p_visitor_id, p_event_type, v_path, p_product_id, v_term);
END;
$$;

REVOKE ALL ON FUNCTION public.log_marketplace_event(uuid, text, text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_marketplace_event(uuid, text, text, uuid, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_get_marketplace_analytics(p_days integer DEFAULT 30)
RETURNS TABLE (
  page_views bigint,
  unique_visitors bigint,
  searches bigint,
  product_views bigint,
  daily_activity jsonb,
  top_searches jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_days integer := greatest(1, least(coalesce(p_days, 30), 90));
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_sole_market_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    count(*) FILTER (WHERE e.event_type = 'page_view')::bigint,
    count(DISTINCT e.visitor_id)::bigint,
    count(*) FILTER (WHERE e.event_type = 'search')::bigint,
    count(*) FILTER (WHERE e.event_type = 'product_view')::bigint,
    coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'day', d.day::date::text,
          'page_views', coalesce(x.page_views, 0),
          'searches', coalesce(x.searches, 0),
          'product_views', coalesce(x.product_views, 0)
        ) ORDER BY d.day
      )
      FROM generate_series(
        current_date - (v_days - 1),
        current_date,
        interval '1 day'
      ) AS d(day)
      LEFT JOIN LATERAL (
        SELECT
          count(*) FILTER (WHERE ev.event_type = 'page_view')::bigint AS page_views,
          count(*) FILTER (WHERE ev.event_type = 'search')::bigint AS searches,
          count(*) FILTER (WHERE ev.event_type = 'product_view')::bigint AS product_views
        FROM public.marketplace_analytics_events ev
        WHERE ev.created_at >= d.day
          AND ev.created_at < d.day + interval '1 day'
      ) x ON true
    ), '[]'::jsonb),
    coalesce((
      SELECT jsonb_agg(jsonb_build_object('term', s.search_term, 'count', s.total) ORDER BY s.total DESC)
      FROM (
        SELECT ev.search_term, count(*)::bigint AS total
        FROM public.marketplace_analytics_events ev
        WHERE ev.event_type = 'search'
          AND ev.created_at >= now() - make_interval(days => v_days)
          AND ev.search_term IS NOT NULL
        GROUP BY ev.search_term
        ORDER BY total DESC
        LIMIT 10
      ) s
    ), '[]'::jsonb)
  FROM public.marketplace_analytics_events e
  WHERE e.created_at >= now() - make_interval(days => v_days);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_marketplace_analytics(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_marketplace_analytics(integer) TO authenticated;

COMMENT ON TABLE public.product_images IS
  'Additional seller product photos. The first image remains mirrored in products.image_url for backward compatibility.';
COMMENT ON TABLE public.marketplace_analytics_events IS
  'Anonymous, session-scoped marketplace usage events. No names, emails, IP addresses, or account IDs are stored.';
