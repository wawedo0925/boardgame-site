-- Read-only accounting report. No payment or attendance records are modified.
begin;
create or replace function public.owner_revenue_report()
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare report jsonb;
begin
  if auth.uid() is distinct from '330488c9-cce1-4758-a70a-3ff63b676ea8'::uuid
     or not coalesce(public.is_main_admin(),false) then
    raise exception '수입 내역은 소유자만 확인할 수 있습니다.' using errcode='42501';
  end if;
  select jsonb_build_object('generated_at',now(),'events',coalesce(jsonb_agg(row_data order by started_at desc,id),'[]'::jsonb))
  into report from (
    select e.id,e.started_at,jsonb_build_object(
      'id',e.id,'title',e.title,'started_at',e.started_at,'ended_at',e.ended_at,
      'event_status',e.event_status,'event_kind',e.event_kind,
      'participation_fee',e.participation_fee,'is_half_night',e.is_half_night,
      'participants',coalesce((select jsonb_agg(jsonb_build_object(
        'user_id',p.user_id,'name',coalesce(f.activity_name,'이름 미정'),
        'attendance_status',p.attendance_status,'participation_role',p.participation_role,
        'gm_pending',p.gm_pending,'half_night_part',p.half_night_part,
        'site_role',coalesce(r.role,'MEMBER'),
        'party_gm',exists(select 1 from public.event_party_gm_requests g where g.event_id=e.id and g.user_id=p.user_id),
        'murder_gm',exists(select 1 from public.murder_event_plays w
          cross join lateral jsonb_array_elements(w.members) m
          where w.event_id=e.id and not w.cancelled and m->>'user_id'=p.user_id::text and m->>'role'='GM')
      ) order by f.activity_name,p.user_id)
      from public.event_participants p left join public.profiles f on f.id=p.user_id
      left join public.site_roles r on r.user_id=p.user_id where p.event_id=e.id),'[]'::jsonb)
    ) row_data from public.events e
  ) rows;
  return report;
end $$;
revoke all on function public.owner_revenue_report() from public,anon;
grant execute on function public.owner_revenue_report() to authenticated;
commit;
