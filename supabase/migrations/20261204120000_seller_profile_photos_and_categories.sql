ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('seller-avatars', 'seller-avatars', true, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "Public can view seller avatars" ON storage.objects;
CREATE POLICY "Public can view seller avatars" ON storage.objects FOR SELECT
USING (bucket_id = 'seller-avatars');

DROP POLICY IF EXISTS "Sellers can upload own avatar" ON storage.objects;
CREATE POLICY "Sellers can upload own avatar" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'seller-avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "Sellers can update own avatar" ON storage.objects;
CREATE POLICY "Sellers can update own avatar" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'seller-avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
WITH CHECK (bucket_id = 'seller-avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "Sellers can delete own avatar" ON storage.objects;
CREATE POLICY "Sellers can delete own avatar" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'seller-avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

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
  SELECT jsonb_build_object(
    'seller', jsonb_build_object(
      'display_name', COALESCE(NULLIF(pr.display_name, ''), 'SOLE MARKET PH Seller'),
      'location', pr.location, 'bio', pr.bio, 'messenger_url', pr.messenger_url, 'avatar_url', pr.avatar_url
    ),
    'expires_at', v_link.expires_at,
    'products', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'brand', p.brand, 'category', p.category, 'size', p.size,
        'price', p.price, 'description', p.description, 'image_url', p.image_url,
        'images', COALESCE((SELECT jsonb_agg(pi.image_url ORDER BY pi.sort_order, pi.created_at)
          FROM public.product_images pi WHERE pi.product_id = p.id), '[]'::jsonb)
      ) ORDER BY p.created_at DESC)
      FROM public.products p WHERE p.seller_id = v_link.seller_id AND p.status = 'approved' AND p.listing_type = 'on_hand'
    ), '[]'::jsonb)
  ) INTO v_result FROM public.profiles pr WHERE pr.id = v_link.seller_id;
  RETURN v_result;
END;
$function$;
