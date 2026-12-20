-- Public, read-only marketplace stock preview for guests.
-- Keep seller dashboard access on the existing authenticated-only RPC.
CREATE OR REPLACE FUNCTION public.get_public_marketplace_seller_stock(p_seller_id uuid)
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
  IF p_seller_id IS NULL THEN RETURN NULL; END IF;

  SELECT s.expires_at INTO v_expiry
  FROM public.seller_subscriptions s
  WHERE s.seller_id = p_seller_id
    AND s.status = 'active'
    AND s.membership_tier = 'silver'
    AND s.expires_at IS NOT NULL
    AND s.expires_at > now()
  ORDER BY s.expires_at DESC LIMIT 1;

  IF v_expiry IS NULL THEN RETURN NULL; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.seller_verifications v
    WHERE v.seller_id = p_seller_id AND v.status = 'verified'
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
    'expires_at', v_expiry,
    'products', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', p.id, 'title', p.title, 'brand', p.brand, 'category', p.category,
          'size', p.size, 'price', p.price, 'description', p.description,
          'image_url', p.image_url,
          'images', COALESCE((
            SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order, pi.created_at)
            FROM public.product_images pi WHERE pi.product_id = p.id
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

REVOKE ALL ON FUNCTION public.get_public_marketplace_seller_stock(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_marketplace_seller_stock(uuid) TO anon, authenticated;
