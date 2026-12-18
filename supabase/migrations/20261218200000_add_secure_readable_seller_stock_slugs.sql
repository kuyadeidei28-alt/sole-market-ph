-- Readable public paths for private seller stock links.
-- The slug is only a locator; viewing still requires an authenticated buyer
-- and a currently active Silver membership. The original random token hash remains intact.

ALTER TABLE public.seller_store_links
  ADD COLUMN IF NOT EXISTS public_slug text;

CREATE UNIQUE INDEX IF NOT EXISTS seller_store_links_public_slug_uidx
  ON public.seller_store_links(public_slug)
  WHERE public_slug IS NOT NULL;

CREATE OR REPLACE FUNCTION public.create_seller_store_link(p_token text, p_slug text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_expiry timestamptz := now() + interval '30 days';
  v_base text;
  v_slug text;
  v_suffix text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_token IS NULL OR char_length(p_token) < 40 OR char_length(p_token) > 100
     OR p_token !~ '^[A-Za-z0-9_-]+$' THEN RAISE EXCEPTION 'Invalid share token'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.seller_subscriptions s
    WHERE s.seller_id = auth.uid() AND s.status = 'active'
      AND s.membership_tier = 'silver' AND s.expires_at > now()
  ) THEN RAISE EXCEPTION 'An active Silver membership is required to create a Share Stock link'; END IF;

  v_base := trim(both '-' from left(regexp_replace(lower(coalesce(p_slug, 'seller')), '[^a-z0-9]+', '-', 'g'), 48));
  IF v_base = '' THEN v_base := 'seller'; END IF;
  v_slug := v_base;
  WHILE EXISTS (SELECT 1 FROM public.seller_store_links l WHERE l.public_slug = v_slug) LOOP
    v_suffix := lower(substr(encode(extensions.gen_random_bytes(3), 'hex'), 1, 5));
    v_slug := left(v_base, 42) || '-' || v_suffix;
  END LOOP;

  INSERT INTO public.seller_store_links(seller_id, token_hash, expires_at, public_slug)
  VALUES (auth.uid(), encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex'), v_expiry, v_slug);
  RETURN v_slug;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_shared_seller_store_by_slug(p_slug text)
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
  IF auth.uid() IS NULL OR p_slug IS NULL OR char_length(p_slug) > 64
     OR p_slug !~ '^[a-z0-9-]+$' THEN RETURN NULL; END IF;

  SELECT * INTO v_link FROM public.seller_store_links l
  WHERE l.public_slug = p_slug AND l.revoked_at IS NULL AND l.expires_at > now()
  LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.seller_subscriptions s
    WHERE s.seller_id = v_link.seller_id AND s.status = 'active'
      AND s.membership_tier = 'silver' AND s.expires_at IS NOT NULL AND s.expires_at > now()
  ) THEN RETURN NULL; END IF;

  SELECT jsonb_build_object(
    'seller', jsonb_build_object(
      'display_name', COALESCE(NULLIF(pr.display_name, ''), 'SOLE MARKET PH Seller'),
      'location', pr.location,
      'contact_phone', NULLIF(BTRIM(pr.contact_phone), ''),
      'bio', pr.bio,
      'messenger_url', pr.messenger_url,
      'avatar_url', pr.avatar_url,
      'cover_image_url', pr.cover_image_url,
      'video_call_open', COALESCE(pr.video_call_open, false),
      'vouch_verification_open', COALESCE(pr.vouch_verification_open, false)
    ),
    'expires_at', v_link.expires_at,
    'products', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'brand', p.brand, 'category', p.category,
        'size', p.size, 'price', p.price, 'description', p.description,
        'image_url', p.image_url,
        'images', COALESCE((
          SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order, pi.created_at)
          FROM public.product_images pi WHERE pi.product_id = p.id
        ), '[]'::jsonb)
      ) ORDER BY p.created_at DESC)
      FROM public.products p
      WHERE p.seller_id = v_link.seller_id AND p.status = 'approved' AND p.listing_type = 'on_hand'
    ), '[]'::jsonb)
  ) INTO v_result
  FROM public.profiles pr WHERE pr.id = v_link.seller_id;
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_shared_seller_store_metadata_by_slug(p_slug text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE(NULLIF(BTRIM(pr.display_name), ''), 'SOLE MARKET PH Seller')
  FROM public.seller_store_links l
  JOIN public.profiles pr ON pr.id = l.seller_id
  WHERE l.public_slug = p_slug
    AND l.revoked_at IS NULL AND l.expires_at > now()
    AND EXISTS (
      SELECT 1 FROM public.seller_subscriptions s
      WHERE s.seller_id = l.seller_id AND s.status = 'active'
        AND s.membership_tier = 'silver' AND s.expires_at > now()
    )
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.create_seller_store_link(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_seller_store_link(text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.get_shared_seller_store_by_slug(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_seller_store_by_slug(text) TO authenticated;
REVOKE ALL ON FUNCTION public.get_shared_seller_store_metadata_by_slug(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_seller_store_metadata_by_slug(text) TO anon, authenticated;
