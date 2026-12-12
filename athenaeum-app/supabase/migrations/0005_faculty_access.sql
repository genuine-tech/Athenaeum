begin;

-- Profile names are editable. Campus access comes from administrator-managed Auth metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case new.raw_app_meta_data->>'campus_role'
      when 'faculty' then 'faculty'
      when 'admin' then 'admin'
      else 'student'
    end
  )
  on conflict (id) do update set role = excluded.role
    where public.profiles.role is distinct from excluded.role;
  return new;
end;
$$;

-- Keep existing names, departments and semesters on role changes.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of raw_app_meta_data on auth.users
  for each row execute function public.handle_new_user();

-- Older clients may still send a role through the previous profile sync endpoint.
create or replace function public.check_campus_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned text;
begin
  select raw_app_meta_data->>'campus_role' into assigned
    from auth.users where id = new.id;
  if new.role is distinct from
    (case when assigned in ('faculty', 'admin') then assigned else 'student' end)
  then
    raise exception 'Campus access must be assigned in Auth' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_campus_role on public.profiles;
create trigger enforce_campus_role
  before insert or update of role, id on public.profiles
  for each row execute function public.check_campus_role();

commit;
