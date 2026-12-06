-- Silver-only seller share links and authenticated buyer access.
-- The active Silver subscription is checked at creation AND every link view.

CREATE OR REPLACE FUNCTION public.create_seller_store_link(p_token text)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_expiry timestamptz := now() + interval '30 days';
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_token IS NULL OR char_length(p_token) < 40 OR char_length(p_token) > 100
     OR p_token !~ '^[A-Za-z0-9_-]+$' THEN
    RAISE EXCEPTION 'Invalid share token';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.seller_subscriptions s
    WHERE s.seller_id = auth.uid()
      AND s.status = 'active'
      AND s.membership_tier = 'silver'
      AND s.expires_at IS NOT NULL
      AND s.expires_at > now()
  ) THEN
    RAISE EXCEPTION 'An active Silver membership is required to create a Share Stock link';
  END IF;

  INSERT INTO public.seller_store_links (seller_id, token_hash, expires_at)
  VALUES (
    auth.uid(),
    encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex'),
    v_expiry
  );

  RETURN v_expiry;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_shared_seller_store(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_link public.seller_store_links%ROWTYPE;
  v_result jsonb;
BEGIN
  -- Buyers must have a real authenticated session.
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  IF p_token IS NULL OR char_length(p_token) < 40 OR char_length(p_token) > 100
     OR p_token !~ '^[A-Za-z0-9_-]+$' THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_link
  FROM public.seller_store_links l
  WHERE l.token_hash = encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
    AND l.revoked_at IS NULL
    AND l.expires_at > now()
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Re-check Silver eligibility on every view; expiry, downgrade, or suspension
  -- immediately disables all previously generated links.
  IF NOT EXISTS (
    SELECT 1
    FROM public.seller_subscriptions s
    WHERE s.seller_id = v_link.seller_id
      AND s.status = 'active'
      AND s.membership_tier = 'silver'
      AND s.expires_at IS NOT NULL
      AND s.expires_at > now()
  ) THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'seller', jsonb_build_object(
      'display_name', COALESCE(NULLIF(pr.display_name, ''), 'SOLE MARKET PH Seller'),
      'location', pr.location,
      'bio', pr.bio,
      'messenger_url', pr.messenger_url,
      'avatar_url', pr.avatar_url
    ),
    'expires_at', v_link.expires_at,
    'products', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'title', p.title,
          'brand', p.brand,
          'category', p.category,
          'size', p.size,
          'price', p.price,
          'description', p.description,
          'image_url', p.image_url,
          'images', COALESCE((
            SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order, pi.created_at)
            FROM public.product_images pi
            WHERE pi.product_id = p.id
          ), '[]'::jsonb)
        ) ORDER BY p.created_at DESC
      )
      FROM public.products p
      WHERE p.seller_id = v_link.seller_id
        AND p.status = 'approved'
        AND p.listing_type = 'on_hand'
    ), '[]'::jsonb)
  ) INTO v_result
  FROM public.profiles pr
  WHERE pr.id = v_link.seller_id;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_seller_store_link(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_seller_store_link(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_shared_seller_store(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_seller_store(text) TO authenticated;


-- Marketplace stock previews: any signed-in buyer may open an active Silver seller's
-- approved On-Hand collection directly from a marketplace listing.
CREATE OR REPLACE FUNCTION public.get_marketplace_seller_stock(p_seller_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_expiry timestamptz;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR p_seller_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT s.expires_at INTO v_expiry
  FROM public.seller_subscriptions s
  WHERE s.seller_id = p_seller_id
    AND s.status = 'active'
    AND s.membership_tier = 'silver'
    AND s.expires_at IS NOT NULL
    AND s.expires_at > now()
  ORDER BY s.expires_at DESC
  LIMIT 1;

  IF v_expiry IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'seller', jsonb_build_object(
      'display_name', COALESCE(NULLIF(pr.display_name, ''), 'SOLE MARKET PH Seller'),
      'location', pr.location,
      'bio', pr.bio,
      'messenger_url', pr.messenger_url,
      'avatar_url', pr.avatar_url
    ),
    'expires_at', v_expiry,
    'products', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'title', p.title,
          'brand', p.brand,
          'category', p.category,
          'size', p.size,
          'price', p.price,
          'description', p.description,
          'image_url', p.image_url,
          'images', COALESCE((
            SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order, pi.created_at)
            FROM public.product_images pi
            WHERE pi.product_id = p.id
          ), '[]'::jsonb)
        ) ORDER BY p.created_at DESC
      )
      FROM public.products p
      WHERE p.seller_id = p_seller_id
        AND p.status = 'approved'
        AND p.listing_type = 'on_hand'
    ), '[]'::jsonb)
  ) INTO v_result
  FROM public.profiles pr
  WHERE pr.id = p_seller_id;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_marketplace_seller_stock(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_marketplace_seller_stock(uuid) TO authenticated;
