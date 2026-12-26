begin;
create or replace function public.owner_event_join_time(p_event_id uuid, p_user_id uuid)
returns table (first_applied_at timestamptz, registered_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is distinct from '330488c9-cce1-4758-a70a-3ff63b676ea8'::uuid
     or public.is_main_admin() is not true then
    raise exception '참가 신청 시각을 조회할 권한이 없습니다.' using errcode='42501';
  end if;
  return query
    select coalesce(f.joined_at, p.joined_at), p.joined_at
    from public.event_participants p
    left join public.event_first_joins f on f.event_id=p.event_id and f.user_id=p.user_id
    where p.event_id=p_event_id and p.user_id=p_user_id;
end $$;
revoke all on function public.owner_event_join_time(uuid,uuid) from public, anon;
grant execute on function public.owner_event_join_time(uuid,uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
