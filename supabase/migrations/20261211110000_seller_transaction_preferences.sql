ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS video_call_open boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS vouch_verification_open boolean NOT NULL DEFAULT false;

DROP FUNCTION IF EXISTS public.public_seller_avatars(uuid[]);

CREATE FUNCTION public.public_seller_avatars(p_seller_ids uuid[])
RETURNS TABLE (seller_id uuid, avatar_url text, messenger_url text, video_call_open boolean, vouch_verification_open boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT p.id, p.avatar_url, NULLIF(BTRIM(p.messenger_url), ''),
         COALESCE(p.video_call_open, false), COALESCE(p.vouch_verification_open, false)
  FROM public.profiles p
  WHERE p.id = ANY(COALESCE(p_seller_ids, ARRAY[]::uuid[]))
    AND EXISTS (SELECT 1 FROM public.products pr WHERE pr.seller_id = p.id AND pr.status = 'approved');
$function$;

REVOKE ALL ON FUNCTION public.public_seller_avatars(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_seller_avatars(uuid[]) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_shared_seller_store(p_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_link public.seller_store_links%ROWTYPE; v_result jsonb;
BEGIN
  IF p_token IS NULL OR char_length(p_token) < 40 OR char_length(p_token) > 100 OR p_token !~ '^[A-Za-z0-9_-]+$' THEN RETURN NULL; END IF;
  SELECT * INTO v_link FROM public.seller_store_links l
  WHERE l.token_hash = encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
    AND l.revoked_at IS NULL AND l.expires_at > now() LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.seller_subscriptions s WHERE s.seller_id=v_link.seller_id AND s.status='active' AND s.membership_tier='silver' AND s.expires_at IS NOT NULL AND s.expires_at>now()) THEN RETURN NULL; END IF;
  SELECT jsonb_build_object(
    'seller', jsonb_build_object(
      'display_name', COALESCE(NULLIF(pr.display_name,''),'SOLE MARKET PH Seller'),
      'location',pr.location,'bio',pr.bio,'messenger_url',pr.messenger_url,'avatar_url',pr.avatar_url,
      'video_call_open',COALESCE(pr.video_call_open,false),'vouch_verification_open',COALESCE(pr.vouch_verification_open,false)
    ),
    'expires_at',v_link.expires_at,
    'products',COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',p.id,'title',p.title,'brand',p.brand,'category',p.category,'size',p.size,'price',p.price,
        'description',p.description,'image_url',p.image_url,
        'images',COALESCE((SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order,pi.created_at) FROM public.product_images pi WHERE pi.product_id=p.id),'[]'::jsonb)
      ) ORDER BY p.created_at DESC)
      FROM public.products p WHERE p.seller_id=v_link.seller_id AND p.status='approved' AND p.listing_type='on_hand'
    ),'[]'::jsonb)
  ) INTO v_result FROM public.profiles pr WHERE pr.id=v_link.seller_id;
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_marketplace_seller_stock(p_seller_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_expiry timestamptz; v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR p_seller_id IS NULL THEN RETURN NULL; END IF;
  SELECT s.expires_at INTO v_expiry FROM public.seller_subscriptions s
  WHERE s.seller_id=p_seller_id AND s.status='active' AND s.membership_tier='silver'
    AND s.expires_at IS NOT NULL AND s.expires_at>now()
  ORDER BY s.expires_at DESC LIMIT 1;
  IF v_expiry IS NULL THEN RETURN NULL; END IF;
  SELECT jsonb_build_object(
    'seller',jsonb_build_object(
      'display_name',COALESCE(NULLIF(pr.display_name,''),'SOLE MARKET PH Seller'),
      'location',pr.location,'bio',pr.bio,'messenger_url',pr.messenger_url,'avatar_url',pr.avatar_url,
      'video_call_open',COALESCE(pr.video_call_open,false),'vouch_verification_open',COALESCE(pr.vouch_verification_open,false)
    ),
    'expires_at',v_expiry,
    'products',COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',p.id,'title',p.title,'brand',p.brand,'category',p.category,'size',p.size,'price',p.price,
        'description',p.description,'image_url',p.image_url,
        'images',COALESCE((SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order,pi.created_at) FROM public.product_images pi WHERE pi.product_id=p.id),'[]'::jsonb)
      ) ORDER BY p.created_at DESC)
      FROM public.products p WHERE p.seller_id=p_seller_id AND p.status='approved' AND p.listing_type='on_hand'
    ),'[]'::jsonb)
  ) INTO v_result FROM public.profiles pr WHERE pr.id=p_seller_id;
  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_shared_seller_store(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_seller_store(text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.get_marketplace_seller_stock(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_marketplace_seller_stock(uuid) TO authenticated;