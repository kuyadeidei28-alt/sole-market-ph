create policy "Sole Market admins can delete announcements"
on public.announcements
for delete
to authenticated
using (public.is_sole_market_admin());
