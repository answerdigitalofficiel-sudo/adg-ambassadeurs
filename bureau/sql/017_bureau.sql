-- ============================================================
-- ADG BUREAU — migration 017 (construite À CÔTÉ de l'application actuelle)
-- À coller dans Supabase (projet ADG) > SQL Editor > Run. Rejouable.
-- Ajoute uniquement des tables et fonctions « bureau_* » : l'application actuelle ne change pas.
-- Deux petits correctifs additifs sur des fonctions existantes (voir bloc DO à la fin) :
--   1) handle_new_user : les comptes créés par un lien d'invitation Bureau n'ont pas de profil ambassadeur ;
--   2) admin_pay : autorisé aussi au département finances, seulement quand la direction active les paiements.
-- ============================================================

-- ---------- Tables ----------
create table if not exists public.bureau_settings (id int primary key check (id = 1), pay_enabled boolean not null default false);
insert into public.bureau_settings(id) values (1) on conflict do nothing;

create table if not exists public.bureau_departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null check (kind in ('commercial','finance','clientele','autre')),
  created_at timestamptz not null default now()
);

create table if not exists public.bureau_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  bureau_role text not null check (bureau_role in ('ceo','assistant','dept_head','dept_member')),
  department_id uuid references public.bureau_departments(id) on delete set null,
  full_name text not null default '', email text not null default '', phone text not null default '', address text not null default '',
  cv_path text, photo_path text, id_doc_path text,
  status text not null default 'invited' check (status in ('invited','active','suspended')),
  invite_token text unique, invite_expires_at timestamptz,
  invited_by uuid, created_at timestamptz not null default now(), completed_at timestamptz,
  check (bureau_role in ('ceo','assistant') or department_id is not null)
);
create unique index if not exists bureau_one_head on public.bureau_members(department_id) where bureau_role = 'dept_head' and status <> 'suspended';

create table if not exists public.bureau_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references public.bureau_members(id) on delete set null,   -- null = message automatique de la direction
  recipient_id uuid references public.bureau_members(id) on delete cascade,
  department_id uuid references public.bureau_departments(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','dossier')),
  title text not null default '', body text not null default '', file_path text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  check ((recipient_id is null) <> (department_id is null))
);
create index if not exists bureau_msg_rcpt on public.bureau_messages(recipient_id, created_at desc);
create index if not exists bureau_msg_dept on public.bureau_messages(department_id, created_at desc);
create table if not exists public.bureau_reads (member_id uuid not null references public.bureau_members(id) on delete cascade, conv_key text not null, last_read_at timestamptz not null default now(), primary key (member_id, conv_key));

create table if not exists public.bureau_group_posts (
  id uuid primary key default gen_random_uuid(),
  univ_id uuid not null references public.universities(id) on delete cascade,
  sender_id uuid not null references public.bureau_members(id) on delete cascade,
  body text not null, created_at timestamptz not null default now()
);
create index if not exists bureau_gp_univ on public.bureau_group_posts(univ_id, created_at desc);

create table if not exists public.bureau_requests (   -- demandes de comptes du département commercial aux managers
  id uuid primary key default gen_random_uuid(),
  manager_id uuid not null references public.profiles(id) on delete cascade,
  from_member uuid references public.bureau_members(id) on delete set null,
  message text not null, status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(), closed_at timestamptz
);

create table if not exists public.bureau_subscribers (   -- alimentée automatiquement par chaque produit
  id uuid primary key default gen_random_uuid(),
  product text not null, full_name text not null default '', email text not null default '', phone text not null default '',
  starts_on date, ends_on date,
  usage_count int not null default 0, last_used_at timestamptz, created_at timestamptz not null default now(),
  unique (product, email)
);
create table if not exists public.bureau_usage_days (sub_id uuid not null references public.bureau_subscribers(id) on delete cascade, day date not null, primary key (sub_id, day));

create table if not exists public.bureau_tickets (
  id uuid primary key default gen_random_uuid(),
  product text not null, subscriber_id uuid references public.bureau_subscribers(id) on delete set null,
  client_name text not null default '', client_email text not null default '', client_phone text not null default '',
  category text not null default '', message text not null,
  status text not null default 'open' check (status in ('open','answered','contact_later','closed')),
  answer text, answered_by uuid references public.bureau_members(id) on delete set null, answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bureau_tk_status on public.bureau_tickets(status, created_at desc);

-- ---------- Fonctions d'aide (sécurité) ----------
create or replace function public.bureau_member_id() returns uuid language sql security definer stable set search_path = public as $$
  select id from bureau_members where user_id = auth.uid() and status = 'active' limit 1; $$;
create or replace function public.bureau_dept_id() returns uuid language sql security definer stable set search_path = public as $$
  select department_id from bureau_members where user_id = auth.uid() and status = 'active' limit 1; $$;
create or replace function public.bureau_is_direction() returns boolean language sql security definer stable set search_path = public as $$
  select public.is_admin() or exists (select 1 from bureau_members where user_id = auth.uid() and status = 'active' and bureau_role in ('ceo','assistant')); $$;
create or replace function public.bureau_in_kind(k text) returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from bureau_members m join bureau_departments d on d.id = m.department_id where m.user_id = auth.uid() and m.status = 'active' and d.kind = k); $$;
create or replace function public.bureau_can_pay() returns boolean language sql security definer stable set search_path = public as $$
  select public.bureau_in_kind('finance') and coalesce((select pay_enabled from bureau_settings where id = 1), false); $$;
create or replace function public.bureau_token_valid(t text) returns boolean language sql security definer stable set search_path = public as $$
  select t is not null and exists (select 1 from bureau_members where invite_token = t and status = 'invited' and (invite_expires_at is null or invite_expires_at > now())); $$;
create or replace function public.bureau_can_talk(a uuid, b uuid) returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from bureau_members x, bureau_members y
   where x.id = a and y.id = b and x.id <> y.id and x.status = 'active' and y.status = 'active'
     and ( x.bureau_role in ('ceo','assistant')
        or (y.bureau_role in ('ceo','assistant') and x.bureau_role = 'dept_head')
        or (x.department_id is not null and x.department_id = y.department_id))); $$;
create or replace function public.bureau_file_visible(p_name text) returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from bureau_messages m where m.file_path = p_name
    and (m.sender_id = public.bureau_member_id() or m.recipient_id = public.bureau_member_id() or m.department_id = public.bureau_dept_id())); $$;
revoke all on function public.bureau_member_id(), public.bureau_dept_id(), public.bureau_is_direction(), public.bureau_in_kind(text), public.bureau_can_pay(), public.bureau_token_valid(text), public.bureau_can_talk(uuid, uuid), public.bureau_file_visible(text) from public, anon;
grant execute on function public.bureau_member_id(), public.bureau_dept_id(), public.bureau_is_direction(), public.bureau_in_kind(text), public.bureau_can_pay(), public.bureau_can_talk(uuid, uuid), public.bureau_file_visible(text) to authenticated;

-- ---------- Sécurité (RLS) : lecture seule ; toutes les écritures passent par les fonctions ----------
alter table public.bureau_settings enable row level security;
alter table public.bureau_departments enable row level security;
alter table public.bureau_members enable row level security;
alter table public.bureau_messages enable row level security;
alter table public.bureau_reads enable row level security;
alter table public.bureau_group_posts enable row level security;
alter table public.bureau_requests enable row level security;
alter table public.bureau_subscribers enable row level security;
alter table public.bureau_usage_days enable row level security;
alter table public.bureau_tickets enable row level security;

drop policy if exists bu_settings_sel on public.bureau_settings;
create policy bu_settings_sel on public.bureau_settings for select using (public.bureau_is_direction() or public.bureau_member_id() is not null);
drop policy if exists bu_dept_sel on public.bureau_departments;
create policy bu_dept_sel on public.bureau_departments for select using (public.bureau_is_direction() or public.bureau_member_id() is not null);
drop policy if exists bu_mem_sel on public.bureau_members;
create policy bu_mem_sel on public.bureau_members for select using (user_id = auth.uid() or public.bureau_is_direction());
drop policy if exists bu_msg_sel on public.bureau_messages;
create policy bu_msg_sel on public.bureau_messages for select using (
  sender_id = public.bureau_member_id() or recipient_id = public.bureau_member_id()
  or (department_id is not null and (department_id = public.bureau_dept_id() or public.bureau_is_direction())));
drop policy if exists bu_reads_sel on public.bureau_reads;
create policy bu_reads_sel on public.bureau_reads for select using (member_id = public.bureau_member_id());
drop policy if exists bu_gp_sel on public.bureau_group_posts;
create policy bu_gp_sel on public.bureau_group_posts for select using (public.in_team_room(univ_id) or public.bureau_is_direction() or public.bureau_in_kind('commercial'));
drop policy if exists bu_req_sel on public.bureau_requests;
create policy bu_req_sel on public.bureau_requests for select using (public.bureau_is_direction() or public.bureau_in_kind('commercial'));
drop policy if exists bu_sub_sel on public.bureau_subscribers;
create policy bu_sub_sel on public.bureau_subscribers for select using (public.bureau_is_direction() or public.bureau_in_kind('clientele'));
drop policy if exists bu_tk_sel on public.bureau_tickets;
create policy bu_tk_sel on public.bureau_tickets for select using (public.bureau_is_direction() or public.bureau_in_kind('clientele'));
drop policy if exists bu_use_sel on public.bureau_usage_days;
create policy bu_use_sel on public.bureau_usage_days for select using (public.bureau_is_direction() or public.bureau_in_kind('clientele'));
revoke insert, update, delete, truncate on public.bureau_settings, public.bureau_departments, public.bureau_members, public.bureau_messages, public.bureau_reads, public.bureau_group_posts, public.bureau_requests, public.bureau_subscribers, public.bureau_usage_days, public.bureau_tickets from anon, authenticated;

-- ---------- Fichiers (CV, photos, pièces d'identité, dossiers) : dossier privé ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bureau', 'bureau', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;
drop policy if exists bureau_files_insert on storage.objects;
create policy bureau_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'bureau' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists bureau_files_select on storage.objects;
create policy bureau_files_select on storage.objects for select to authenticated using (bucket_id = 'bureau' and ((storage.foldername(name))[1] = auth.uid()::text or public.bureau_is_direction() or public.bureau_file_visible(name)));

do $$ begin alter publication supabase_realtime add table public.bureau_messages; exception when duplicate_object then null; end $$;

-- ---------- DIRECTION : départements, invitations, paiements ----------
create or replace function public.bureau_ensure_direction() returns void language plpgsql security definer set search_path = public as $$
begin
  -- L'administrateur actuel d'ADG devient automatiquement CEO dans le Bureau.
  if public.is_admin() and not exists (select 1 from bureau_members where user_id = auth.uid()) then
    insert into bureau_members(user_id, bureau_role, full_name, email, status, completed_at)
    select p.id, 'ceo', coalesce(nullif(p.full_name, ''), 'Direction ADG'), coalesce((select email from auth.users where id = p.id), ''), 'active', now() from profiles p where p.id = auth.uid();
  end if;
end $$;

create or replace function public.bureau_create_department(p_name text, p_kind text) returns uuid language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  if not public.bureau_is_direction() then raise exception 'Interdit'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Nom du département obligatoire'; end if;
  if p_kind not in ('commercial','finance','clientele','autre') then raise exception 'Type invalide'; end if;
  insert into bureau_departments(name, kind) values (trim(p_name), p_kind) returning id into did;
  return did;
end $$;

create or replace function public.bureau_invite(p_role text, p_dept uuid, p_name text, p_email text, p_phone text, p_address text) returns text language plpgsql security definer set search_path = public as $$
declare tok text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if not public.bureau_is_direction() then raise exception 'Interdit'; end if;
  if p_role not in ('ceo','assistant','dept_head','dept_member') then raise exception 'Rôle invalide'; end if;
  if p_role in ('dept_head','dept_member') and not exists (select 1 from bureau_departments where id = p_dept) then raise exception 'Choisissez un département'; end if;
  if p_role = 'dept_head' and exists (select 1 from bureau_members where department_id = p_dept and bureau_role = 'dept_head' and status <> 'suspended') then raise exception 'Ce département a déjà un responsable'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Le nom est obligatoire'; end if;
  insert into bureau_members(bureau_role, department_id, full_name, email, phone, address, status, invite_token, invite_expires_at, invited_by)
  values (p_role, case when p_role in ('ceo','assistant') then null else p_dept end, trim(p_name), lower(trim(coalesce(p_email, ''))), trim(coalesce(p_phone, '')), trim(coalesce(p_address, '')), 'invited', tok, now() + interval '14 days', auth.uid());
  return tok;
end $$;

create or replace function public.bureau_regenerate_invite(p_member uuid) returns text language plpgsql security definer set search_path = public as $$
declare tok text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if not public.bureau_is_direction() then raise exception 'Interdit'; end if;
  update bureau_members set invite_token = tok, invite_expires_at = now() + interval '14 days' where id = p_member and status = 'invited';
  if not found then raise exception 'Invitation introuvable'; end if;
  return tok;
end $$;

create or replace function public.bureau_set_member_status(p_member uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.bureau_is_direction() then raise exception 'Interdit'; end if;
  if p_status not in ('active','suspended') then raise exception 'Statut invalide'; end if;
  update bureau_members set status = p_status where id = p_member and user_id is not null and user_id <> auth.uid();
end $$;

create or replace function public.bureau_set_pay(p_enabled boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.bureau_is_direction() then raise exception 'Interdit'; end if;
  update bureau_settings set pay_enabled = coalesce(p_enabled, false) where id = 1;
end $$;

-- ---------- INVITATION PAR LIEN : lecture publique minimale + acceptation ----------
create or replace function public.bureau_invite_info(p_token text) returns json language sql security definer stable set search_path = public as $$
  select coalesce((select json_build_object('valid', true, 'full_name', m.full_name, 'email', m.email, 'phone', m.phone, 'address', m.address,
           'bureau_role', m.bureau_role, 'department', d.name, 'kind', d.kind)
     from bureau_members m left join bureau_departments d on d.id = m.department_id
    where m.invite_token = p_token and m.status = 'invited' and (m.invite_expires_at is null or m.invite_expires_at > now())), json_build_object('valid', false)); $$;

create or replace function public.bureau_welcome(p_member uuid) returns void language plpgsql security definer set search_path = public as $$
declare m record; k text; fn text; t1 text; t2 text; t3 text;
begin
  select b.*, d.kind as kind, d.name as dname into m from bureau_members b left join bureau_departments d on d.id = b.department_id where b.id = p_member;
  fn := split_part(m.full_name, ' ', 1);
  t1 := format($t$Bienvenue dans ADG Bureau, %s ! Votre compte est actif. Cette application est désormais votre outil de travail virtuel chez Answer Digital : c'est ici que vous recevez vos missions, échangez avec votre équipe, envoyez et recevez vos dossiers.$t$, fn);
  if m.bureau_role in ('ceo','assistant') then
    t2 := $t$Vous faites partie de la direction ADG. Depuis l'onglet Organisation, vous créez les départements, enregistrez les responsables et les membres, générez leurs liens d'invitation et décidez quand le département finances peut payer. Vous recevez les dossiers de chaque responsable de département et vous leur envoyez vos consignes.$t$;
  else
    k := m.kind;
    t2 := case k
      when 'commercial' then $t$Mission du département Commercial & Marketing : piloter directement les managers, suivre leur évolution et les performances de leurs équipes, leur demander des comptes, et participer à chaque groupe de manager pour lire tout ce qui s'y écrit. Tout se fait depuis l'onglet Commercial.$t$
      when 'finance' then $t$Mission du département Administratif & Financier : accéder à toutes les informations financières des ambassadeurs et managers (gains, dettes, archive des paiements) et les payer lorsque la direction active les paiements. Tout se fait depuis l'onglet Finances.$t$
      when 'clientele' then $t$Mission du département Clientèle & Assistance : vous recevez automatiquement les coordonnées de toute personne abonnée à l'un de nos produits (nom, email, téléphone, début et fin d'abonnement, fréquence d'utilisation) et vous répondez aux préoccupations déposées dans les produits. Tout se fait depuis l'onglet Clientèle.$t$
      else $t$Votre responsable vous précisera vos missions.$t$ end;
    if m.bureau_role = 'dept_head' then
      t3 := $t$En tant que responsable : vous parlez avec votre équipe dans la discussion du département ; vous recevez dans l'onglet Dossiers tous les dossiers de votre équipe et vous leur en envoyez ; vous envoyez à la direction vos rapports et dossiers de décision ; de la direction vous recevez objectifs, consignes, validations et autorisations.$t$;
    else
      t3 := $t$En tant que membre d'équipe : vous parlez avec votre responsable et vos collègues dans la discussion du département ; vous recevez et envoyez vos dossiers via l'onglet Dossiers ; vos dossiers destinés à la direction passent par votre responsable, qui les transmet.$t$;
    end if;
  end if;
  insert into bureau_messages(sender_id, recipient_id, kind, body, is_system) values (null, p_member, 'text', t1, true);
  insert into bureau_messages(sender_id, recipient_id, kind, body, is_system) values (null, p_member, 'text', t2, true);
  if t3 is not null then insert into bureau_messages(sender_id, recipient_id, kind, body, is_system) values (null, p_member, 'text', t3, true); end if;
end $$;
revoke all on function public.bureau_welcome(uuid) from public, anon, authenticated;

create or replace function public.bureau_accept_invite(p_token text, p_name text, p_email text, p_phone text, p_address text, p_cv text, p_photo text, p_id text) returns uuid
language plpgsql security definer set search_path = public as $$
declare m record; uid text := auth.uid()::text;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if exists (select 1 from bureau_members where user_id = auth.uid()) then raise exception 'Ce compte est déjà rattaché au Bureau'; end if;
  select * into m from bureau_members where invite_token = p_token and status = 'invited' and (invite_expires_at is null or invite_expires_at > now()) for update;
  if not found then raise exception 'Lien invalide ou expiré'; end if;
  if least(length(trim(coalesce(p_name, ''))), length(trim(coalesce(p_email, ''))), length(trim(coalesce(p_phone, ''))), length(trim(coalesce(p_address, '')))) < 2 then raise exception 'Tous les champs sont obligatoires'; end if;
  if coalesce(p_cv, '') = '' or coalesce(p_photo, '') = '' or coalesce(p_id, '') = '' then raise exception 'CV, photo passeport et pièce d''identité sont obligatoires'; end if;
  if split_part(p_cv, '/', 1) <> uid or split_part(p_photo, '/', 1) <> uid or split_part(p_id, '/', 1) <> uid then raise exception 'Fichier invalide'; end if;
  update bureau_members set user_id = auth.uid(), full_name = trim(p_name), email = lower(trim(p_email)), phone = trim(p_phone), address = trim(p_address),
         cv_path = p_cv, photo_path = p_photo, id_doc_path = p_id, status = 'active', invite_token = null, completed_at = now() where id = m.id;
  perform public.bureau_welcome(m.id);
  return m.id;
end $$;
grant execute on function public.bureau_invite_info(text) to anon, authenticated;

-- ---------- ANNUAIRE ET MESSAGERIE ----------
create or replace function public.bureau_directory() returns table(id uuid, full_name text, bureau_role text, department_id uuid, department_name text, kind text, email text, phone text, status text)
language sql security definer stable set search_path = public as $$
  select m.id, m.full_name, m.bureau_role, m.department_id, d.name, d.kind, m.email, m.phone, m.status
    from bureau_members m left join bureau_departments d on d.id = m.department_id
   where (public.bureau_member_id() is not null or public.bureau_is_direction()) and (m.status = 'active' or public.bureau_is_direction())
   order by m.full_name; $$;

create or replace function public.bureau_send(p_to uuid, p_dept uuid, p_kind text, p_body text, p_title text default '', p_file text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.bureau_member_id(); mid uuid; b text := left(coalesce(trim(p_body), ''), 4000);
begin
  if v_me is null then raise exception 'Interdit'; end if;
  if p_kind not in ('text','dossier') then raise exception 'Type invalide'; end if;
  if (p_to is null) = (p_dept is null) then raise exception 'Destinataire invalide'; end if;
  if p_kind = 'text' and b = '' then raise exception 'Message vide'; end if;
  if p_kind = 'dossier' and coalesce(trim(p_title), '') = '' then raise exception 'Donnez un titre au dossier'; end if;
  if p_file is not null and split_part(p_file, '/', 1) <> auth.uid()::text then raise exception 'Fichier invalide'; end if;
  if p_to is not null then
    if not public.bureau_can_talk(v_me, p_to) then raise exception 'Vous ne pouvez pas écrire à cette personne'; end if;
  elsif not (p_dept = public.bureau_dept_id() or public.bureau_is_direction()) then raise exception 'Ce n''est pas votre département'; end if;
  insert into bureau_messages(sender_id, recipient_id, department_id, kind, title, body, file_path)
  values (v_me, p_to, p_dept, p_kind, left(coalesce(trim(p_title), ''), 160), b, p_file) returning id into mid;
  return mid;
end $$;

create or replace function public.bureau_mark_read(p_key text) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.bureau_member_id() is null then raise exception 'Interdit'; end if;
  insert into bureau_reads(member_id, conv_key, last_read_at) values (public.bureau_member_id(), left(coalesce(p_key, ''), 80), now())
  on conflict (member_id, conv_key) do update set last_read_at = excluded.last_read_at;
end $$;

-- ---------- DÉPARTEMENT COMMERCIAL & MARKETING : gérer les managers ----------
create or replace function public.bureau_managers_overview() returns table(manager_id uuid, full_name text, phone text, university_id uuid, university_name text, active boolean, team_size int, validated_sales int, sales_7d int, sales_today int, points int, unpaid_points int)
language sql security definer stable set search_path = public as $$
  select m.id, m.full_name, m.phone, m.university_id, u.name, m.active,
    (select count(*)::int from profiles a where a.role = 'ambassador' and a.stage = 'active' and m.university_id is not null and a.university_id = m.university_id),
    (select count(*)::int from sales s join profiles a on a.id = s.ambassador_id where m.university_id is not null and a.university_id = m.university_id and s.status = 'validated'),
    (select count(*)::int from sales s join profiles a on a.id = s.ambassador_id where m.university_id is not null and a.university_id = m.university_id and s.status = 'validated' and coalesce(s.validated_at, s.created_at) >= now() - interval '7 days'),
    (select count(*)::int from sales s join profiles a on a.id = s.ambassador_id where m.university_id is not null and a.university_id = m.university_id and s.status = 'validated' and (coalesce(s.validated_at, s.created_at) at time zone 'Africa/Kinshasa')::date = (now() at time zone 'Africa/Kinshasa')::date),
    (select coalesce(sum(l.points), 0)::int from manager_ledger l where l.manager_id = m.id),
    (select coalesce(sum(l.points), 0)::int from manager_ledger l where l.manager_id = m.id and l.payment_id is null)
  from profiles m left join universities u on u.id = m.university_id
  where m.role = 'manager' and (public.bureau_is_direction() or public.bureau_in_kind('commercial'))
  order by m.full_name; $$;

create or replace function public.bureau_manager_team(p_manager uuid) returns table(id uuid, full_name text, phone text, stage text, is_chief boolean, active boolean, validated_sales int, sales_7d int, sales_today int, points int)
language sql security definer stable set search_path = public as $$
  select a.id, a.full_name, a.phone, a.stage, a.is_chief, a.active,
    (select count(*)::int from sales s where s.ambassador_id = a.id and s.status = 'validated'),
    (select count(*)::int from sales s where s.ambassador_id = a.id and s.status = 'validated' and coalesce(s.validated_at, s.created_at) >= now() - interval '7 days'),
    (select count(*)::int from sales s where s.ambassador_id = a.id and s.status = 'validated' and (coalesce(s.validated_at, s.created_at) at time zone 'Africa/Kinshasa')::date = (now() at time zone 'Africa/Kinshasa')::date),
    (select coalesce(sum(l.points), 0)::int from points_ledger l where l.ambassador_id = a.id)
  from profiles a, profiles m
  where m.id = p_manager and m.role = 'manager' and m.university_id is not null and a.role = 'ambassador' and a.university_id = m.university_id
    and (public.bureau_is_direction() or public.bureau_in_kind('commercial'))
  order by a.full_name; $$;

create or replace function public.bureau_groups() returns table(univ_id uuid, university_name text, manager_name text)
language sql security definer stable set search_path = public as $$
  select u.id, u.name, (select p.full_name from profiles p where p.role = 'manager' and p.university_id = u.id limit 1)
  from universities u where public.bureau_is_direction() or public.bureau_in_kind('commercial') order by u.name; $$;

-- Tout ce qui s'est écrit dans le groupe d'un manager (messages existants + interventions du Bureau)
create or replace function public.bureau_group_feed(p_univ uuid, p_limit int default 200) returns table(id uuid, at timestamptz, sender text, sender_role text, kind text, body text, from_bureau boolean)
language sql security definer stable set search_path = public as $$
  select * from (
    select cm.id, cm.created_at as at, p.full_name as sender, p.role::text as sender_role, cm.kind::text, cm.body, false as from_bureau
      from chat_messages cm join profiles p on p.id = cm.sender_id
     where cm.univ_id = p_univ and (public.bureau_is_direction() or public.bureau_in_kind('commercial'))
    union all
    select g.id, g.created_at, bm.full_name, 'bureau', 'text', g.body, true
      from bureau_group_posts g join bureau_members bm on bm.id = g.sender_id
     where g.univ_id = p_univ and (public.bureau_is_direction() or public.bureau_in_kind('commercial'))
  ) t order by at desc limit least(coalesce(p_limit, 200), 500); $$;

create or replace function public.bureau_group_post(p_univ uuid, p_body text) returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if not (public.bureau_is_direction() or public.bureau_in_kind('commercial')) or public.bureau_member_id() is null then raise exception 'Interdit'; end if;
  if length(trim(coalesce(p_body, ''))) < 1 then raise exception 'Message vide'; end if;
  insert into bureau_group_posts(univ_id, sender_id, body) values (p_univ, public.bureau_member_id(), left(trim(p_body), 2000)) returning id into gid;
  return gid;
end $$;

create or replace function public.bureau_ask_account(p_manager uuid, p_message text) returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  if not (public.bureau_is_direction() or public.bureau_in_kind('commercial')) or public.bureau_member_id() is null then raise exception 'Interdit'; end if;
  if not exists (select 1 from profiles where id = p_manager and role = 'manager') then raise exception 'Manager introuvable'; end if;
  if length(trim(coalesce(p_message, ''))) < 3 then raise exception 'Écrivez votre demande'; end if;
  insert into bureau_requests(manager_id, from_member, message) values (p_manager, public.bureau_member_id(), left(trim(p_message), 1000)) returning id into rid;
  insert into notifications(ambassador_id, message) values (p_manager, '📋 Le département Commercial vous demande des comptes : ' || left(trim(p_message), 300));
  return rid;
end $$;

create or replace function public.bureau_close_request(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.bureau_is_direction() or public.bureau_in_kind('commercial')) then raise exception 'Interdit'; end if;
  update bureau_requests set status = 'closed', closed_at = now() where id = p_id;
end $$;

-- ---------- DÉPARTEMENT ADMINISTRATIF & FINANCIER ----------
create or replace function public.bureau_pay_overview() returns table(person_id uuid, full_name text, person_role text, university_name text, momo_network text, momo_number text, points int, gross numeric, debt numeric, net numeric)
language sql security definer stable set search_path = public as $$
  with t as (
    select p.id, p.full_name, p.role::text as r, p.university_id, p.momo_network, p.momo_number,
      case when p.role = 'manager' then (select coalesce(sum(l.points), 0) from manager_ledger l where l.manager_id = p.id and l.payment_id is null)
           else (select coalesce(sum(l.points), 0) from points_ledger l where l.ambassador_id = p.id and l.payment_id is null) end as pts,
      case when p.role = 'manager' then (select coalesce(sum(l.usd), 0) from manager_ledger l where l.manager_id = p.id and l.payment_id is null)
           else (select coalesce(sum(l.usd), 0) from points_ledger l where l.ambassador_id = p.id and l.payment_id is null) end as g,
      (select coalesce(sum(d.amount_usd - d.repaid_usd), 0) from debts d where d.person_id = p.id and d.status = 'open') as debt
    from profiles p where p.role = 'manager' or (p.role = 'ambassador' and p.stage = 'active'))
  select t.id, t.full_name, t.r, u.name, t.momo_network, t.momo_number, t.pts::int, round(t.g, 2), round(t.debt, 2), round(t.g - least(t.g, t.debt), 2)
    from t left join universities u on u.id = t.university_id
   where (public.bureau_is_direction() or public.bureau_in_kind('finance')) and (t.pts > 0 or t.g > 0 or t.debt > 0)
   order by t.g - least(t.g, t.debt) desc, t.full_name; $$;

create or replace function public.bureau_payments_archive(p_limit int default 300) returns setof public.payments
language sql security definer stable set search_path = public as $$
  select * from payments where public.bureau_is_direction() or public.bureau_in_kind('finance') order by created_at desc limit least(coalesce(p_limit, 300), 1000); $$;

create or replace function public.bureau_debts() returns table(id uuid, person_id uuid, person_name text, amount_usd numeric, repaid_usd numeric, reason text, created_at timestamptz)
language sql security definer stable set search_path = public as $$
  select d.id, d.person_id, p.full_name, d.amount_usd, d.repaid_usd, d.reason, d.created_at from debts d join profiles p on p.id = d.person_id
   where d.status = 'open' and (public.bureau_is_direction() or public.bureau_in_kind('finance')) order by d.created_at desc; $$;

-- Le paiement réutilise admin_pay (archive inchangeable, dettes déduites, compteur remis à zéro) ; autorisé seulement si la direction a activé les paiements.
create or replace function public.bureau_pay(p_user uuid, p_method text, p_reference text, p_expected numeric default null) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin() or public.bureau_can_pay()) then raise exception 'Les paiements ne sont pas activés par la direction'; end if;
  return public.admin_pay(p_user, p_method, p_reference, p_expected);
end $$;

-- ---------- DÉPARTEMENT CLIENTÈLE & ASSISTANCE ----------
-- Appelées par les produits (cahier, etc.) : voir bureau/product-kit.js
create or replace function public.bureau_register_subscriber(p_product text, p_name text, p_email text, p_phone text, p_starts date default null, p_ends date default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid; em text := lower(trim(coalesce(p_email, '')));
begin
  if length(trim(coalesce(p_product, ''))) < 2 or em = '' then raise exception 'Produit et email obligatoires'; end if;
  insert into bureau_subscribers(product, full_name, email, phone, starts_on, ends_on)
  values (left(trim(p_product), 80), left(trim(coalesce(p_name, '')), 120), left(em, 160), left(trim(coalesce(p_phone, '')), 40), coalesce(p_starts, current_date), p_ends)
  on conflict (product, email) do update set full_name = coalesce(nullif(excluded.full_name, ''), bureau_subscribers.full_name), phone = coalesce(nullif(excluded.phone, ''), bureau_subscribers.phone),
     starts_on = coalesce(excluded.starts_on, bureau_subscribers.starts_on), ends_on = coalesce(excluded.ends_on, bureau_subscribers.ends_on)
  returning id into sid;
  return sid;
end $$;

create or replace function public.bureau_touch_usage(p_sub uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into bureau_usage_days(sub_id, day) values (p_sub, (now() at time zone 'Africa/Kinshasa')::date) on conflict do nothing;
  update bureau_subscribers set usage_count = usage_count + 1, last_used_at = now() where id = p_sub;
end $$;

create or replace function public.bureau_submit_ticket(p_product text, p_sub uuid, p_name text, p_email text, p_phone text, p_category text, p_message text) returns json
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  if length(trim(coalesce(p_message, ''))) < 5 then raise exception 'Décrivez votre préoccupation'; end if;
  insert into bureau_tickets(product, subscriber_id, client_name, client_email, client_phone, category, message)
  values (left(trim(coalesce(p_product, '')), 80), (select id from bureau_subscribers where id = p_sub), left(trim(coalesce(p_name, '')), 120), left(lower(trim(coalesce(p_email, ''))), 160), left(trim(coalesce(p_phone, '')), 40), left(trim(coalesce(p_category, '')), 80), left(trim(p_message), 3000))
  returning id into tid;
  return json_build_object('id', tid, 'message', 'Merci, votre préoccupation a bien été reçue et elle est prise très au sérieux. Notre équipe clientèle vous répondra ou vous contactera très bientôt : gardez espoir, nous allons vous aider.');
end $$;

create or replace function public.bureau_ticket_status(p_id uuid) returns json language sql security definer stable set search_path = public as $$
  select coalesce((select json_build_object('status', status, 'answer', answer, 'answered_at', answered_at) from bureau_tickets where id = p_id), json_build_object('status', 'unknown')); $$;
grant execute on function public.bureau_register_subscriber(text, text, text, text, date, date), public.bureau_touch_usage(uuid), public.bureau_submit_ticket(text, uuid, text, text, text, text, text), public.bureau_ticket_status(uuid) to anon, authenticated;

create or replace function public.bureau_subscribers_list() returns table(id uuid, product text, full_name text, email text, phone text, starts_on date, ends_on date, expired boolean, usage_count int, last_used_at timestamptz, days_30 int)
language sql security definer stable set search_path = public as $$
  select s.id, s.product, s.full_name, s.email, s.phone, s.starts_on, s.ends_on, (s.ends_on is not null and s.ends_on < current_date), s.usage_count, s.last_used_at,
    (select count(*)::int from bureau_usage_days u where u.sub_id = s.id and u.day > current_date - 30)
  from bureau_subscribers s where public.bureau_is_direction() or public.bureau_in_kind('clientele') order by s.created_at desc limit 2000; $$;

create or replace function public.bureau_answer_ticket(p_id uuid, p_answer text, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.bureau_is_direction() or public.bureau_in_kind('clientele')) then raise exception 'Interdit'; end if;
  if p_status not in ('answered','contact_later','closed') then raise exception 'Statut invalide'; end if;
  update bureau_tickets set status = p_status, answer = coalesce(nullif(trim(p_answer), ''), answer), answered_by = public.bureau_member_id(), answered_at = now() where id = p_id;
end $$;

-- ---------- Droits d'exécution ----------
do $$
declare f text;
begin
  foreach f in array array[
    'bureau_ensure_direction()', 'bureau_create_department(text,text)', 'bureau_invite(text,uuid,text,text,text,text)', 'bureau_regenerate_invite(uuid)', 'bureau_set_member_status(uuid,text)',
    'bureau_set_pay(boolean)', 'bureau_accept_invite(text,text,text,text,text,text,text,text)', 'bureau_directory()', 'bureau_send(uuid,uuid,text,text,text,text)', 'bureau_mark_read(text)',
    'bureau_managers_overview()', 'bureau_manager_team(uuid)', 'bureau_groups()', 'bureau_group_feed(uuid,int)', 'bureau_group_post(uuid,text)', 'bureau_ask_account(uuid,text)', 'bureau_close_request(uuid)',
    'bureau_pay_overview()', 'bureau_payments_archive(int)', 'bureau_debts()', 'bureau_pay(uuid,text,text,numeric)', 'bureau_subscribers_list()', 'bureau_answer_ticket(uuid,text,text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- Correctifs additifs sur deux fonctions existantes ----------
do $$
declare src text; new_src text;
begin
  -- 1) handle_new_user : un compte créé par lien d'invitation Bureau valide n'a pas de profil ambassadeur
  select pg_get_functiondef('public.handle_new_user()'::regprocedure) into src;
  if position('bureau_token' in src) = 0 then
    new_src := replace(src, 'declare uni uuid;', 'declare uni uuid; bt text;');
    new_src := replace(new_src, 'begin uni := nullif(', 'bt := new.raw_user_meta_data->>''bureau_token''; if bt is not null and public.bureau_token_valid(bt) then return new; end if; begin uni := nullif(');
    if position('bureau_token' in new_src) > 0 then execute new_src; else raise notice 'handle_new_user a changé : patch Bureau non appliqué (à faire à la main)'; end if;
  end if;
  -- 2) admin_pay : autorisé au département finances quand la direction a activé les paiements
  select pg_get_functiondef('public.admin_pay(uuid,text,text,numeric)'::regprocedure) into src;
  if position('bureau_can_pay' in src) = 0 then
    new_src := replace(src, 'if not public.is_admin() then', 'if not (public.is_admin() or public.bureau_can_pay()) then');
    if new_src <> src then execute new_src; else raise notice 'admin_pay a changé : patch Bureau non appliqué (à faire à la main)'; end if;
  end if;
end $$;
