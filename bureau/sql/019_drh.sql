-- ADG BUREAU 019 : espace DRH. À coller dans Supabase (projet ADG) > SQL Editor > Run. Rejouable.
-- DRH = responsable d'un département dont le nom contient « DRH », « RH » ou « Ressources humaines ».
create table if not exists public.drh_messages (
  id uuid primary key default gen_random_uuid(),
  manager_id uuid references public.profiles(id) on delete cascade,
  member_id uuid references public.bureau_members(id) on delete cascade,
  from_drh boolean not null,
  sender_name text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check ((manager_id is null) <> (member_id is null))
);
alter table public.drh_messages enable row level security;
revoke all on public.drh_messages from anon, authenticated;

create or replace function public.bureau_is_drh() returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from bureau_members m join bureau_departments d on d.id = m.department_id
    where m.user_id = auth.uid() and m.status = 'active' and m.bureau_role = 'dept_head'
      and d.name ~* '(\mdrh\M|\mrh\M|ressources? +humaines?)'); $$;

create or replace function public.drh_me() returns json language sql security definer stable set search_path = public as $$
  select json_build_object('drh', public.bureau_is_drh(),
    'view', public.bureau_is_drh() or public.bureau_is_direction(),
    'commercial', exists (select 1 from bureau_members m join bureau_departments d on d.id = m.department_id
       where m.user_id = auth.uid() and m.status = 'active' and m.bureau_role = 'dept_head' and d.kind = 'commercial')); $$;

-- Statistiques, évolution et montants. AUCUN numéro ni email d'ambassadeur n'est renvoyé.
create or replace function public.drh_overview() returns json language plpgsql security definer stable set search_path = public as $$
declare first_month date := (date_trunc('month', now() at time zone 'Africa/Kinshasa') - interval '5 months')::date; res json;
begin
  if not (public.bureau_is_drh() or public.bureau_is_direction()) then raise exception 'Réservé au DRH'; end if;
  select json_build_object(
    'months', (select json_agg(to_char(g, 'YYYY-MM') order by g) from generate_series(first_month::timestamp, first_month::timestamp + interval '5 months', interval '1 month') g),
    'managers', coalesce((select json_agg(json_build_object(
        'id', p.id, 'name', p.full_name, 'active', p.active,
        'momo', nullif(trim(concat_ws(' ', p.momo_network, p.momo_number)), ''),
        'zone_ids', coalesce((select json_agg(z.university_id) from manager_zones z where z.manager_id = p.id), '[]'::json),
        'zones', (select string_agg(u.name, ', ' order by u.name) from manager_zones z join universities u on u.id = z.university_id where z.manager_id = p.id),
        'usd', (select coalesce(sum(l.usd), 0) from manager_ledger l where l.manager_id = p.id and l.payment_id is null),
        'debt', (select coalesce(sum(d.amount_usd - d.repaid_usd), 0) from debts d where d.person_id = p.id and d.status = 'open')
      ) order by p.full_name) from profiles p where p.role = 'manager'), '[]'::json),
    'ambassadors', coalesce((select json_agg(json_build_object(
        'id', p.id, 'name', p.full_name, 'active', p.active, 'stage', p.stage, 'chief', p.is_chief,
        'zone_id', p.university_id, 'zone', u.name,
        'm', (select json_agg((select count(*) from sales s where s.ambassador_id = p.id and s.status = 'validated'
                 and date_trunc('month', coalesce(s.validated_at, s.created_at) at time zone 'Africa/Kinshasa') = g) order by g)
              from generate_series(first_month::timestamp, first_month::timestamp + interval '5 months', interval '1 month') g),
        'total', (select count(*) from sales s where s.ambassador_id = p.id and s.status = 'validated'),
        'd7', (select count(*) from sales s where s.ambassador_id = p.id and s.status = 'validated' and coalesce(s.validated_at, s.created_at) >= now() - interval '7 days'),
        'usd', (select coalesce(sum(l.usd), 0) from points_ledger l where l.ambassador_id = p.id and l.payment_id is null),
        'debt', (select coalesce(sum(d.amount_usd - d.repaid_usd), 0) from debts d where d.person_id = p.id and d.status = 'open')
      ) order by p.full_name) from profiles p left join universities u on u.id = p.university_id where p.role = 'ambassador'), '[]'::json)
  ) into res;
  return res;
end $$;

-- ---------- Messagerie du DRH : managers et responsable Commercial & Marketing uniquement ----------
create or replace function public.drh_contacts() returns json language plpgsql security definer stable set search_path = public as $$
begin
  if not public.bureau_is_drh() then raise exception 'Réservé au DRH'; end if;
  return (select coalesce(json_agg(c order by c.unread desc, c.last_at desc nulls last, c.kind, c.name), '[]'::json) from (
    select 'commercial' as kind, m.id, m.full_name as name,
      (select count(*) from drh_messages x where x.member_id = m.id and not x.from_drh and x.read_at is null) as unread,
      (select max(created_at) from drh_messages x where x.member_id = m.id) as last_at
    from bureau_members m join bureau_departments d on d.id = m.department_id
    where m.status = 'active' and m.bureau_role = 'dept_head' and d.kind = 'commercial'
    union all
    select 'manager', p.id, p.full_name,
      (select count(*) from drh_messages x where x.manager_id = p.id and not x.from_drh and x.read_at is null),
      (select max(created_at) from drh_messages x where x.manager_id = p.id)
    from profiles p where p.role = 'manager') c);
end $$;

create or replace function public.drh_thread(p_kind text, p_id uuid) returns json language plpgsql security definer set search_path = public as $$
begin
  if not public.bureau_is_drh() then raise exception 'Réservé au DRH'; end if;
  update drh_messages set read_at = now() where not from_drh and read_at is null
    and ((p_kind = 'manager' and manager_id = p_id) or (p_kind = 'commercial' and member_id = p_id));
  return (select coalesce(json_agg(x order by x.created_at), '[]'::json) from (
    select from_drh, sender_name, body, created_at from drh_messages
    where (p_kind = 'manager' and manager_id = p_id) or (p_kind = 'commercial' and member_id = p_id)
    order by created_at desc limit 200) x);
end $$;

create or replace function public.drh_send(p_kind text, p_id uuid, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare b text := left(trim(coalesce(p_body, '')), 4000); nm text;
begin
  if not public.bureau_is_drh() then raise exception 'Réservé au DRH'; end if;
  if b = '' then raise exception 'Message vide'; end if;
  select full_name into nm from bureau_members where id = public.bureau_member_id();
  if p_kind = 'manager' then
    if not exists (select 1 from profiles where id = p_id and role = 'manager') then raise exception 'Manager introuvable'; end if;
    insert into drh_messages(manager_id, from_drh, sender_name, body) values (p_id, true, coalesce(nm, 'DRH'), b);
    insert into notifications(ambassador_id, message) values (p_id, '💼 Message du DRH : ' || left(b, 300));
  elsif p_kind = 'commercial' then
    if not exists (select 1 from bureau_members m join bureau_departments d on d.id = m.department_id
       where m.id = p_id and m.status = 'active' and m.bureau_role = 'dept_head' and d.kind = 'commercial') then raise exception 'Responsable introuvable'; end if;
    insert into drh_messages(member_id, from_drh, sender_name, body) values (p_id, true, coalesce(nm, 'DRH'), b);
  else raise exception 'Destinataire invalide';
  end if;
end $$;

-- Côté manager et responsable Commercial : lire et répondre au DRH
create or replace function public.drh_my_thread() returns json language plpgsql security definer set search_path = public as $$
declare mgr uuid; mem uuid;
begin
  select id into mgr from profiles where id = auth.uid() and role = 'manager';
  if mgr is null and (public.drh_me()->>'commercial')::boolean then mem := public.bureau_member_id(); end if;
  if mgr is null and mem is null then return null; end if;
  update drh_messages set read_at = now() where from_drh and read_at is null and (manager_id = mgr or member_id = mem);
  return (select coalesce(json_agg(x order by x.created_at), '[]'::json) from (
    select from_drh, sender_name, body, created_at from drh_messages
    where manager_id = mgr or member_id = mem order by created_at desc limit 200) x);
end $$;

create or replace function public.drh_reply(p_body text) returns void language plpgsql security definer set search_path = public as $$
declare mgr uuid; mem uuid; b text := left(trim(coalesce(p_body, '')), 4000);
begin
  select id into mgr from profiles where id = auth.uid() and role = 'manager';
  if mgr is null and (public.drh_me()->>'commercial')::boolean then mem := public.bureau_member_id(); end if;
  if mgr is null and mem is null then raise exception 'Interdit'; end if;
  if b = '' then raise exception 'Message vide'; end if;
  insert into drh_messages(manager_id, member_id, from_drh, sender_name, body)
  values (mgr, mem, false, coalesce((select full_name from profiles where id = mgr), (select full_name from bureau_members where id = mem), ''), b);
end $$;

revoke all on function public.bureau_is_drh(), public.drh_me(), public.drh_overview(), public.drh_contacts(), public.drh_thread(text, uuid), public.drh_send(text, uuid, text), public.drh_my_thread(), public.drh_reply(text) from public, anon;
grant execute on function public.bureau_is_drh(), public.drh_me(), public.drh_overview(), public.drh_contacts(), public.drh_thread(text, uuid), public.drh_send(text, uuid, text), public.drh_my_thread(), public.drh_reply(text) to authenticated;

-- L'ancienne messagerie du Bureau ne doit pas permettre au DRH d'écrire à un ambassadeur
create or replace function public.drh_block_ambassador() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.from_bureau and public.bureau_is_drh() and not exists (select 1 from profiles where id = new.profile_id and role = 'manager') then
    raise exception 'Le DRH ne contacte pas les ambassadeurs';
  end if;
  return new;
end $$;
do $$ begin
  if to_regclass('public.bureau_ext_messages') is not null then
    drop trigger if exists drh_no_ambassador on public.bureau_ext_messages;
    create trigger drh_no_ambassador before insert on public.bureau_ext_messages for each row execute function public.drh_block_ambassador();
  end if;
end $$;

-- Ouvrir au DRH la lecture des salaires (FC) déjà calculés pour le département Finances
do $$ declare f record; d text; n text; begin
  for f in select oid from pg_proc where proname = 'finance_targets' and pronamespace = 'public'::regnamespace loop
    d := pg_get_functiondef(f.oid);
    if d like '%bureau_is_drh%' then continue; end if;
    n := regexp_replace(d, '(public\.)?bureau_in_kind\(\s*''finance''(::text)?\s*\)', '(public.bureau_in_kind(''finance'') or public.bureau_is_drh())', 'g');
    if n <> d then execute n; end if;
  end loop;
end $$;

-- Compte rendu (à m'envoyer en capture si « salaires_ouverts » vaut false)
select (select string_agg(name, ', ') from public.bureau_departments where name ~* '(\mdrh\M|\mrh\M|ressources? +humaines?)') as departement_drh,
  exists (select 1 from pg_proc where proname = 'finance_targets' and prosrc like '%bureau_is_drh%') as salaires_ouverts,
  case when exists (select 1 from pg_proc where proname = 'finance_targets' and prosrc like '%bureau_is_drh%') then null
       else (select prosrc from pg_proc where proname = 'finance_targets' limit 1) end as code_a_m_envoyer;
