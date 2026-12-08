-- Keep the seller's public Messenger contact in one source of truth.
-- The verification form stores the submitted link in seller_verifications.facebook_url.
-- This trigger copies only that contact URL to the seller's own public profile.
CREATE OR REPLACE FUNCTION private.sync_seller_verification_messenger_to_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  UPDATE public.profiles
  SET messenger_url = NULLIF(BTRIM(NEW.facebook_url), '')
  WHERE id = NEW.seller_id
    AND messenger_url IS DISTINCT FROM NULLIF(BTRIM(NEW.facebook_url), '');

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.sync_seller_verification_messenger_to_profile() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_seller_verification_messenger_to_profile ON public.seller_verifications;
CREATE TRIGGER sync_seller_verification_messenger_to_profile
AFTER INSERT OR UPDATE OF facebook_url ON public.seller_verifications
FOR EACH ROW
EXECUTE FUNCTION private.sync_seller_verification_messenger_to_profile();

COMMENT ON FUNCTION private.sync_seller_verification_messenger_to_profile() IS
'Copies the seller-submitted verification Facebook/Messenger URL into that seller profile as the single public Messenger contact source. Runs only from the seller verification trigger.';
