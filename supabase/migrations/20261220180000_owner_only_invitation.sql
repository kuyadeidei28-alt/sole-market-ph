-- Owner-only SOLE MARKET PH invitation link.
-- Owner invitations attribute new accounts to the admin owner without granting
-- referral-partner privileges or issuing invitees their own referral code.

CREATE OR REPLACE FUNCTION public.admin_get_owner_invitation_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_admin_id uuid;
  v_code text;
BEGIN
  IF NOT public.is_sole_market_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT a.user_id INTO v_admin_id
  FROM public.sole_market_admins a
  WHERE a.user_id = auth.uid()
  LIMIT 1;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Admin owner account not found';
  END IF;

  SELECT p.referral_code INTO v_code
  FROM public.profiles p
  WHERE p.id = v_admin_id;

  IF v_code IS NULL OR trim(v_code) = '' THEN
    LOOP
      v_code := 'SMOWNER' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.profiles p WHERE upper(p.referral_code) = upper(v_code)
      );
    END LOOP;

    UPDATE public.profiles
    SET referral_code = v_code,
        is_referral_partner = false,
        commission_rate = 0
    WHERE id = v_admin_id;
  END IF;

  RETURN v_code;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_owner_invitation_code() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_owner_invitation_code() TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_code text;
  v_referrer_id uuid;
  v_owner_invite boolean := false;
  v_invite_id uuid;
  v_new_code text;
  v_initial_partner boolean := false;
BEGIN
  v_code := upper(trim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')));

  IF v_code <> '' THEN
    SELECT a.user_id INTO v_referrer_id
    FROM public.sole_market_admins a
    JOIN public.profiles owner_profile ON owner_profile.id = a.user_id
    WHERE upper(coalesce(owner_profile.referral_code, '')) = v_code
    LIMIT 1;

    IF FOUND THEN
      v_owner_invite := true;
    ELSE
      SELECT id INTO v_invite_id
      FROM public.referral_invites
      WHERE upper(token) = v_code AND claimed_at IS NULL
      FOR UPDATE;

      IF FOUND THEN
        v_initial_partner := true;
        UPDATE public.referral_invites
        SET claimed_by = new.id, claimed_at = now()
        WHERE id = v_invite_id;
      ELSE
        SELECT id INTO v_referrer_id
        FROM public.profiles
        WHERE upper(referral_code) = v_code
          AND is_referral_partner = true
        LIMIT 1;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'Invalid or already-used invitation link';
        END IF;
        IF v_referrer_id = new.id THEN
          RAISE EXCEPTION 'You cannot use your own referral link';
        END IF;
      END IF;
    END IF;
  END IF;

  INSERT INTO public.profiles (id, display_name, referred_by)
  VALUES (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1)),
    v_referrer_id
  )
  ON CONFLICT (id) DO NOTHING;

  IF NOT v_owner_invite AND (v_initial_partner OR v_referrer_id IS NOT NULL) THEN
    LOOP
      v_new_code := 'SM' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.profiles WHERE upper(referral_code) = v_new_code
      );
    END LOOP;

    UPDATE public.profiles
    SET is_referral_partner = true,
        referral_code = coalesce(referral_code, v_new_code),
        commission_rate = 10
    WHERE id = new.id;
  END IF;

  RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
