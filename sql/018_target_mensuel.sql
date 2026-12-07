-- ADG — migration 018 : TARGET MENSUEL unique, réparti en target semaine / jour (lundi au samedi)
-- Déjà appliquée dans Supabase (projet adg-ambassadeurs). Additive : tant qu'aucun target mensuel n'est fixé, l'ancien calcul automatique continue.
-- L'administration fixe le target du mois (onglet Objectifs) : admin_set_monthly_target(p_target). Le jour et la semaine sont recalculés chaque jour sur ce qu'il reste à faire (dimanche = repos).

create table if not exists public.monthly_targets (
  month date primary key check (extract(day from month) = 1),
  target int not null check (target > 0 and target <= 1000000),
  updated_at timestamptz not null default now()
);
alter table public.monthly_targets enable row level security;
drop policy if exists monthly_targets_select on public.monthly_targets;
create policy monthly_targets_select on public.monthly_targets for select to authenticated using (true);
revoke all on public.monthly_targets from anon;
revoke insert, update, delete, truncate on public.monthly_targets from authenticated;

create or replace function public.working_days(p_from date, p_to date) returns int
language sql immutable as $$
  select case when p_from > p_to then 0 else
    (select count(*)::int from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g where extract(isodow from g) <> 7) end $$;

create or replace function public.sales_between(p_amb uuid, p_from date, p_to date) returns int
language sql stable security definer set search_path = public as $$
  select case when p_from > p_to then 0 else
    (select count(*)::int from sales where ambassador_id = p_amb and status = 'validated'
       and (coalesce(validated_at, now()) at time zone 'Africa/Kinshasa')::date between p_from and p_to) end $$;

create or replace function public.monthly_target_for(p_day date) returns int
language sql stable security definer set search_path = public as $$
  select target from monthly_targets where month <= date_trunc('month', p_day)::date order by month desc limit 1 $$;

-- Targets mois / semaine / jour : le jour = (target du mois - ventes avant aujourd'hui) / jours de travail restants (lundi-samedi) ;
-- la semaine = ventes d'avant aujourd'hui dans la semaine + target du jour x jours de travail restants de la semaine.
create or replace function public.calc_periods(p_amb uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  today date := public.app_today();
  mt int := public.monthly_target_for(public.app_today());
  mstart date; mend date; iso int; sunday boolean; wstart date; wend date;
  before_m int; before_w int; mr int; wr int; wd int; wk int; tot_wd int; elapsed_wd int;
  remaining int; d int; stored int; expd int := 0; wt int;
begin
  mstart := date_trunc('month', today)::date;
  mend := (mstart + interval '1 month' - interval '1 day')::date;
  iso := extract(isodow from today)::int;
  sunday := (iso = 7);
  wstart := greatest(mstart, today - (iso - 1));
  wend := least(mend, today - (iso - 1) + 5);
  before_m := public.sales_between(p_amb, mstart, today - 1);
  before_w := public.sales_between(p_amb, wstart, least(today - 1, wend));
  mr := public.sales_between(p_amb, mstart, today);
  wr := public.sales_between(p_amb, wstart, least(today, wend));
  wd := public.working_days(today, mend);
  wk := public.working_days(greatest(today, wstart), wend);
  tot_wd := public.working_days(mstart, mend);
  elapsed_wd := public.working_days(mstart, today - 1);
  if mt is not null then
    remaining := greatest(0, mt - before_m);
    if wd > 0 then d := least(100000, greatest(1, ceil(remaining::numeric / wd)::int)); end if;
    if tot_wd > 0 then expd := round(mt::numeric * elapsed_wd / tot_wd)::int; end if;
    wt := nullif(before_w + coalesce(d, 0) * wk, 0);
  end if;
  select target into stored from targets where ambassador_id = p_amb and kind = 'day' and start_date = today;
  return jsonb_build_object(
    'month_target', mt, 'month_before', before_m, 'month_reached', mr, 'month_expected', expd,
    'week_target', wt, 'week_before', before_w, 'week_reached', wr,
    'day_calc', case when sunday then null else d end,
    'day_target', coalesce(stored, case when sunday then null else d end),
    'next_target', d,
    'day_reached', public.sales_on_day(p_amb, today),
    'is_sunday', sunday, 'days_left_month', wd, 'days_left_week', wk,
    'month_end', mend, 'week_start', wstart, 'week_end', wend);
end $$;

create or replace function public.my_period_targets(p_amb uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare who uuid := coalesce(p_amb, auth.uid());
begin
  if auth.uid() is null then raise exception 'Interdit'; end if;
  if who <> auth.uid() and not public.can_see_targets(who) then raise exception 'Interdit'; end if;
  return public.calc_periods(who);
end $$;

-- (Voir la base pour les définitions complètes de leader_message_month, make_goal et admin_set_monthly_target, créées par cette migration :
--  make_goal conserve l'ancien calcul quand aucun target mensuel n'existe et respecte les targets fixés à la main par l'administration.)

revoke all on function public.working_days(date, date), public.sales_between(uuid, date, date), public.monthly_target_for(date),
  public.calc_periods(uuid), public.leader_message_month(text, jsonb, int, int, int, text, text, int) from public, anon, authenticated;
revoke all on function public.my_period_targets(uuid), public.admin_set_monthly_target(int, date) from public, anon;
grant execute on function public.my_period_targets(uuid), public.admin_set_monthly_target(int, date) to authenticated;
