-- Cover all foreign keys on seller_verification_edit_requests for efficient joins/deletes.
CREATE INDEX IF NOT EXISTS seller_verification_edit_requests_seller_id_idx
  ON public.seller_verification_edit_requests (seller_id);
CREATE INDEX IF NOT EXISTS seller_verification_edit_requests_verification_id_idx
  ON public.seller_verification_edit_requests (verification_id);
CREATE INDEX IF NOT EXISTS seller_verification_edit_requests_reviewed_by_idx
  ON public.seller_verification_edit_requests (reviewed_by);
