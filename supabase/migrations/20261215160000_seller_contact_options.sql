ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS contact_hotline text,
  ADD COLUMN IF NOT EXISTS contact_instagram_url text,
  ADD COLUMN IF NOT EXISTS contact_telegram_url text,
  ADD COLUMN IF NOT EXISTS contact_viber_url text;

-- Publish only seller-selected contact details for sellers with approved listings.
-- Messenger remains the primary contact link.
DROP FUNCTION IF EXISTS public.public_seller_avatars(uuid[]);

CREATE FUNCTION public.public_seller_avatars(p_seller_ids uuid[])
RETURNS TABLE (
  seller_id uuid,
  avatar_url text,
  messenger_url text,
  video_call_open boolean,
  vouch_verification_open boolean,
  contact_phone text,
  contact_hotline text,
  contact_instagram_url text,
  contact_telegram_url text,
  contact_viber_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    p.id,
    p.avatar_url,
    NULLIF(BTRIM(p.messenger_url), ''),
    COALESCE(p.video_call_open, false),
    COALESCE(p.vouch_verification_open, false),
    NULLIF(BTRIM(p.contact_phone), ''),
    NULLIF(BTRIM(p.contact_hotline), ''),
    NULLIF(BTRIM(p.contact_instagram_url), ''),
    NULLIF(BTRIM(p.contact_telegram_url), ''),
    NULLIF(BTRIM(p.contact_viber_url), '')
  FROM public.profiles p
  WHERE p.id = ANY(COALESCE(p_seller_ids, ARRAY[]::uuid[]))
    AND EXISTS (
      SELECT 1 FROM public.products pr
      WHERE pr.seller_id = p.id AND pr.status = 'approved'
    );
$function$;

REVOKE ALL ON FUNCTION public.public_seller_avatars(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_seller_avatars(uuid[]) TO anon, authenticated;
