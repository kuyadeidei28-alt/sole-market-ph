CREATE OR REPLACE FUNCTION public.public_seller_avatars(p_seller_ids uuid[])
RETURNS TABLE(seller_id uuid, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p.id, p.avatar_url
  FROM public.profiles p
  WHERE p.id = ANY(COALESCE(p_seller_ids, ARRAY[]::uuid[]))
    AND p.avatar_url IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.products pr
      WHERE pr.seller_id = p.id AND pr.status = 'approved'
    );
$function$;

REVOKE ALL ON FUNCTION public.public_seller_avatars(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_seller_avatars(uuid[]) TO anon, authenticated;
