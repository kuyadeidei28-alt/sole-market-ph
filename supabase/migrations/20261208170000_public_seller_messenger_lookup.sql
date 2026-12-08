-- Return only the public contact link and avatar for sellers with approved listings.
-- Marketplace product cards use this profile-level value as the single source of truth.
-- No private profile, verification, payment, or account fields are exposed.

DROP FUNCTION IF EXISTS public.public_seller_avatars(uuid[]);

CREATE FUNCTION public.public_seller_avatars(p_seller_ids uuid[])
RETURNS TABLE (
  seller_id uuid,
  avatar_url text,
  messenger_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    p.id,
    p.avatar_url,
    NULLIF(BTRIM(p.messenger_url), '')
  FROM public.profiles p
  WHERE p.id = ANY(COALESCE(p_seller_ids, ARRAY[]::uuid[]))
    AND EXISTS (
      SELECT 1
      FROM public.products pr
      WHERE pr.seller_id = p.id
        AND pr.status = 'approved'
    );
$function$;

REVOKE ALL ON FUNCTION public.public_seller_avatars(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_seller_avatars(uuid[]) TO anon, authenticated;

COMMENT ON FUNCTION public.public_seller_avatars(uuid[]) IS
'Returns only seller_id, public avatar_url, and the seller-published Messenger URL for sellers with at least one approved listing. Marketplace listings must use this profile-level Messenger URL, never a product-level copy.';
