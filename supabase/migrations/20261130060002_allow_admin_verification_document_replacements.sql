-- Admins may upload replacement seller verification documents after an approved edit request.
DROP POLICY IF EXISTS "Admins upload seller verification documents" ON storage.objects;
CREATE POLICY "Admins upload seller verification documents"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'seller-verification-docs'
  AND public.is_sole_market_admin()
);

-- Admins may remove replaced or failed-upload documents from the private verification bucket.
DROP POLICY IF EXISTS "Admins delete seller verification documents" ON storage.objects;
CREATE POLICY "Admins delete seller verification documents"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'seller-verification-docs'
  AND public.is_sole_market_admin()
);
