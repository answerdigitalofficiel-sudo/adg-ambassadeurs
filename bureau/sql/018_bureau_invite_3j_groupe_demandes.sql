-- Appliqué en production le 2026-12-19 (migrations bureau_invite_expire_3_days et bureau_posts_and_requests_for_managers)
-- 1) Invitation au poste : expiration après 3 jours (bureau_invite et bureau_regenerate_invite utilisent interval '3 days', voir 017_bureau.sql).
-- 2) Messages publiés par le Bureau dans le groupe de zone, lisibles par les managers :
create or replace function public.chat_bureau_posts()
returns table(id uuid, univ_id uuid, sender_id uuid, sender_name text, body text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, g.univ_id, g.sender_id, m.full_name, g.body, g.created_at
  from bureau_group_posts g join bureau_members m on m.id = g.sender_id
  where in_team_room(g.univ_id) order by g.created_at desc limit 200 $$;
-- 3) Liste des demandes de comptes adressées au manager connecté :
create or replace function public.my_bureau_requests()
returns table(id uuid, message text, status text, created_at timestamptz, closed_at timestamptz, from_name text)
language sql stable security definer set search_path = public as $$
  select r.id, r.message, r.status, r.created_at, r.closed_at, m.full_name
  from bureau_requests r left join bureau_members m on m.id = r.from_member
  where r.manager_id = auth.uid() order by (r.status='open') desc, r.created_at desc limit 50 $$;
revoke all on function public.chat_bureau_posts(), public.my_bureau_requests() from public, anon;
grant execute on function public.chat_bureau_posts(), public.my_bureau_requests() to authenticated;
