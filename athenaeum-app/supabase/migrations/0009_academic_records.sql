begin;

-- An editor supplies the revision it loaded. New records use revision zero.
alter table public.student_grades add column if not exists revision integer not null default 1;
alter table public.timetable_slots add column if not exists revision integer not null default 1;
alter table public.college_notices add column if not exists revision integer not null default 1;
alter table public.attendance_records add column if not exists revision integer not null default 1;

create or replace function public.save_academic_record(
  actor uuid, kind text, target uuid, expected integer, fields jsonb
) returns uuid language plpgsql security invoker set search_path = public
as $$
declare
  course subjects%rowtype;
  instructor text;
  saved uuid;
  starts time;
  ends time;
begin
  select coalesce(nullif(trim(full_name), ''), 'Campus staff') into instructor
    from profiles where id = actor and role in ('faculty','admin') for share;
  if not found then raise insufficient_privilege; end if;
  if target is null or expected is null or expected < 0 then raise invalid_parameter_value; end if;

  -- Serialize the conflict check and write, including inserts into empty slots.
  perform pg_advisory_xact_lock(hashtext('athenaeum.records.' || kind));
  if kind in ('grades','timetable') then
    select * into course from subjects where id = (fields->>'subject_id')::uuid for share;
    if not found or course.semester is null or nullif(trim(course.department),'') is null then
      raise exception 'Course unavailable' using errcode = '22023';
    end if;
  end if;

  if kind = 'grades' then
    perform 1 from profiles where id = (fields->>'student_id')::uuid and role = 'student'
      and lower(trim(department)) = lower(trim(course.department)) and semester = course.semester for share;
    if not found then raise exception 'Roster changed' using errcode = '22023'; end if;
    if expected = 0 then
      if exists (select 1 from student_grades where student_id = (fields->>'student_id')::uuid
        and subject_id = course.id and semester = course.semester) then return null; end if;
      insert into student_grades(id,student_id,subject_id,semester,internal_marks,end_term_marks,grade,credits)
        values(target,(fields->>'student_id')::uuid,course.id,course.semester,
          (fields->>'internal_marks')::numeric,(fields->>'end_term_marks')::numeric,
          fields->>'grade',(fields->>'credits')::integer) returning id into saved;
    else
      update student_grades set internal_marks=(fields->>'internal_marks')::numeric,
        end_term_marks=(fields->>'end_term_marks')::numeric, grade=fields->>'grade',
        credits=(fields->>'credits')::integer, revision=revision+1
        where id=target and revision=expected and subject_id=course.id and semester=course.semester
          and student_id=(fields->>'student_id')::uuid returning id into saved;
    end if;
  elsif kind = 'notices' then
    if expected = 0 then
      insert into college_notices(id,title,content,category,urgent,published_by)
        values(target,fields->>'title',fields->>'content',fields->>'category',
          (fields->>'urgent')::boolean,instructor) returning id into saved;
    else
      update college_notices set title=fields->>'title',content=fields->>'content',
        category=fields->>'category',urgent=(fields->>'urgent')::boolean,
        published_by=instructor,revision=revision+1
        where id=target and revision=expected returning id into saved;
    end if;
  elsif kind = 'timetable' then
    starts := (fields->>'start_time')::time;
    ends := (fields->>'end_time')::time;
    if starts >= ends then raise invalid_parameter_value; end if;
    if exists (select 1 from timetable_slots where id <> target and day_of_week=fields->>'day_of_week'
        and start_time < ends and end_time > starts
        and ((lower(trim(department))=lower(trim(course.department)) and semester=course.semester)
          or lower(trim(room))=lower(trim(fields->>'room'))
          or lower(trim(faculty_name))=lower(trim(fields->>'faculty_name')))) then
      raise exception 'Schedule conflict' using errcode='23P01';
    end if;
    if expected = 0 then
      insert into timetable_slots(id,subject_id,day_of_week,start_time,end_time,room,faculty_name,department,semester)
        values(target,course.id,fields->>'day_of_week',starts,ends,fields->>'room',
          fields->>'faculty_name',course.department,course.semester) returning id into saved;
    else
      update timetable_slots set day_of_week=fields->>'day_of_week',start_time=starts,end_time=ends,
        room=fields->>'room',faculty_name=fields->>'faculty_name',revision=revision+1,
        department=course.department,semester=course.semester
        where id=target and revision=expected and subject_id=course.id returning id into saved;
    end if;
  elsif kind = 'attendance' then
    update attendance_records set status=fields->>'status',marked_by=actor,revision=revision+1
      where id=target and revision=expected returning id into saved;
  else
    raise invalid_parameter_value;
  end if;
  return saved;
end;
$$;

revoke execute on function public.save_academic_record(uuid,text,uuid,integer,jsonb)
  from public, anon, authenticated;
grant execute on function public.save_academic_record(uuid,text,uuid,integer,jsonb) to service_role;
commit;
