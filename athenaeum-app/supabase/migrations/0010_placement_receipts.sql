begin;

-- Read an existing receipt even if the drive closed after the original request.
-- A shared row lock keeps the decision and insertion on the same drive version.
create or replace function public.apply_for_placement(applicant uuid, opening uuid)
returns jsonb language plpgsql security invoker set search_path = public
as $$
declare
  drive placement_drives%rowtype;
  receipt placement_applications%rowtype;
  inserted boolean := false;
begin
  perform 1 from profiles where id = applicant and role = 'student' for share;
  if not found then raise insufficient_privilege; end if;
  select * into drive from placement_drives where id = opening for share;
  if not found then return null; end if;

  select * into receipt from placement_applications
    where drive_id = opening and student_id = applicant;
  if not found then
    if drive.status is null or drive.status not in ('open', 'closing_soon')
       or drive.deadline <= clock_timestamp() then return null; end if;
    insert into placement_applications (student_id, drive_id, applied_at)
      values (applicant, opening, clock_timestamp())
      on conflict (drive_id, student_id) do nothing returning * into receipt;
    inserted := found;
    if not inserted then
      select * into strict receipt from placement_applications
        where drive_id = opening and student_id = applicant;
    end if;
  end if;
  return jsonb_build_object(
    'created', inserted, 'id', receipt.id, 'drive_id', receipt.drive_id,
    'applied_at', receipt.applied_at, 'status', receipt.status,
    'company_name', drive.company_name, 'role', drive.role
  );
end;
$$;

revoke execute on function public.apply_for_placement(uuid,uuid) from public, anon, authenticated;
grant execute on function public.apply_for_placement(uuid,uuid) to service_role;
commit;
