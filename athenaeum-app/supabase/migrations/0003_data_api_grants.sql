-- Keep application access consistent regardless of a project's default grants.
revoke all on table
  public.profiles, public.subjects, public.resources, public.resource_chunks,
  public.chat_sessions, public.chat_messages, public.resource_feedback,
  public.generated_aids, public.attendance_records, public.placement_drives,
  public.placement_applications, public.timetable_slots, public.student_grades,
  public.college_notices
from public, anon, authenticated;

grant select, insert, update, delete on table
  public.profiles, public.subjects, public.resources, public.resource_chunks,
  public.chat_sessions, public.chat_messages, public.resource_feedback,
  public.generated_aids, public.attendance_records, public.placement_drives,
  public.placement_applications, public.timetable_slots, public.student_grades,
  public.college_notices
to service_role;

-- Browser reads still pass through the tables' row-level security policies.
grant select on table public.subjects, public.resources to anon, authenticated;
grant select (id, full_name, role) on table public.profiles to anon;
grant select on table
  public.profiles, public.chat_sessions, public.chat_messages,
  public.resource_feedback
to authenticated;
grant update (full_name, department, semester) on table public.profiles to authenticated;

-- Semantic search calls this function through the server-side client.
revoke execute on function public.match_resource_chunks(vector, double precision, integer, uuid)
from public, anon, authenticated;
grant execute on function public.match_resource_chunks(vector, double precision, integer, uuid)
to service_role;
