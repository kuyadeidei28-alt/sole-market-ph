-- Enforce the seller photo cap at the database layer, not only in the browser.
CREATE OR REPLACE FUNCTION public.enforce_product_image_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product_seller uuid;
  v_existing_count integer;
BEGIN
  SELECT p.seller_id
    INTO v_product_seller
  FROM public.products p
  WHERE p.id = NEW.product_id
  FOR UPDATE;

  IF v_product_seller IS NULL OR v_product_seller <> NEW.seller_id THEN
    RAISE EXCEPTION 'Product image seller does not match product owner';
  END IF;

  SELECT count(*)::integer
    INTO v_existing_count
  FROM public.product_images pi
  WHERE pi.product_id = NEW.product_id;

  IF v_existing_count >= 20 THEN
    RAISE EXCEPTION 'A product can have no more than 20 photos';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_product_image_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_product_image_limit_before_insert ON public.product_images;
CREATE TRIGGER enforce_product_image_limit_before_insert
BEFORE INSERT ON public.product_images
FOR EACH ROW EXECUTE FUNCTION public.enforce_product_image_limit();
