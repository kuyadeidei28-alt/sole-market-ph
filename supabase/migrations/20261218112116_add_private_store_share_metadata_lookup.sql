CREATE OR REPLACE FUNCTION public.get_shared_seller_store_metadata(p_token text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_seller_name text;
BEGIN
  IF p_token IS NULL
     OR char_length(p_token) < 40
     OR char_length(p_token) > 100
     OR p_token !~ '^[A-Za-z0-9_-]+$' THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(NULLIF(BTRIM(pr.display_name), ''), 'SOLE MARKET PH Seller')
    INTO v_seller_name
  FROM public.seller_store_links l
  JOIN public.profiles pr ON pr.id = l.seller_id
  WHERE l.token_hash = encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
    AND l.revoked_at IS NULL
    AND l.expires_at > now()
    AND EXISTS (
      SELECT 1
      FROM public.seller_subscriptions s
      WHERE s.seller_id = l.seller_id
        AND s.status = 'active'
        AND s.membership_tier = 'silver'
        AND s.expires_at IS NOT NULL
        AND s.expires_at > now()
    )
  LIMIT 1;

  RETURN v_seller_name;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_shared_seller_store_metadata(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_shared_seller_store_metadata(text) FROM anon;
REVOKE ALL ON FUNCTION public.get_shared_seller_store_metadata(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_seller_store_metadata(text) TO anon, authenticated;
