-- ══════════════════════════════════════════════════════════
-- Athenaeum: College ERP, Attendance & Placement Schema
-- Migration: 0002_erp_features.sql
-- ══════════════════════════════════════════════════════════

-- 1. ATTENDANCE SYSTEM
create table if not exists attendance_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references profiles(id) on delete cascade,
  subject_id uuid references subjects(id) on delete cascade,
  lecture_date date not null default current_date,
  slot_time text default '09:00 - 10:00',
  status text check (status in ('present', 'absent', 'late', 'excused')) default 'present',
  marked_by uuid references profiles(id),
  created_at timestamptz default now()
);

alter table attendance_records enable row level security;

drop policy if exists "Users can read attendance" on attendance_records;
create policy "Users can read attendance" on attendance_records
  for select using (true);

drop policy if exists "Faculty can insert attendance" on attendance_records;
create policy "Faculty can insert attendance" on attendance_records
  for insert with check (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('faculty', 'admin')
    )
  );

drop policy if exists "Faculty can update attendance" on attendance_records;
create policy "Faculty can update attendance" on attendance_records
  for update using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('faculty', 'admin')
    )
  );

-- 2. PLACEMENT & CAREER DRIVES
create table if not exists placement_drives (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  company_logo text,
  role text not null,
  employment_type text check (employment_type in ('full_time', 'internship', 'intern_plus_fte')) default 'full_time',
  ctc text not null,
  location text not null,
  deadline timestamptz not null,
  eligibility_criteria text,
  min_cgpa numeric default 7.0,
  eligible_branches text[] default array['Computer Engineering', 'Information Technology', 'Electronics'],
  job_description text,
  status text check (status in ('open', 'closing_soon', 'in_progress', 'completed')) default 'open',
  created_at timestamptz default now()
);

alter table placement_drives enable row level security;

drop policy if exists "Anyone can read placement drives" on placement_drives;
create policy "Anyone can read placement drives" on placement_drives
  for select using (true);

drop policy if exists "Faculty/admin can manage placement drives" on placement_drives;
create policy "Faculty/admin can manage placement drives" on placement_drives
  for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('faculty', 'admin')
    )
  );

-- 3. PLACEMENT APPLICATIONS
create table if not exists placement_applications (
  id uuid primary key default gen_random_uuid(),
  drive_id uuid references placement_drives(id) on delete cascade,
  student_id uuid references profiles(id) on delete cascade,
  status text check (status in ('applied', 'shortlisted_oa', 'interview_round_1', 'hr_round', 'selected', 'rejected')) default 'applied',
  resume_url text,
  applied_at timestamptz default now(),
  unique(drive_id, student_id)
);

alter table placement_applications enable row level security;

drop policy if exists "Users can read own applications or faculty read all" on placement_applications;
create policy "Users can read own applications or faculty read all" on placement_applications
  for select using (
    auth.uid() = student_id or
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('faculty', 'admin')
    )
  );

drop policy if exists "Students can apply" on placement_applications;
create policy "Students can apply" on placement_applications
  for insert with check (auth.uid() = student_id);

-- 4. TIMETABLE SLOTS
create table if not exists timetable_slots (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references subjects(id) on delete cascade,
  day_of_week text check (day_of_week in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')) not null,
  start_time time not null,
  end_time time not null,
  room text not null,
  faculty_name text not null,
  department text default 'Computer Engineering',
  semester int default 5
);

alter table timetable_slots enable row level security;

drop policy if exists "Anyone can read timetable" on timetable_slots;
create policy "Anyone can read timetable" on timetable_slots
  for select using (true);

-- 5. STUDENT GRADES & CGPA
create table if not exists student_grades (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references profiles(id) on delete cascade,
  subject_id uuid references subjects(id) on delete cascade,
  semester int not null,
  internal_marks numeric default 0,
  end_term_marks numeric default 0,
  grade text default 'A',
  credits int default 4,
  created_at timestamptz default now()
);

alter table student_grades enable row level security;

drop policy if exists "Students read own grades or faculty read all" on student_grades;
create policy "Students read own grades or faculty read all" on student_grades
  for select using (
    auth.uid() = student_id or
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('faculty', 'admin')
    )
  );

-- 6. COLLEGE NOTICES & CIRCULARS
create table if not exists college_notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  category text check (category in ('exam', 'placement', 'academic', 'holiday', 'event', 'general')) default 'general',
  urgent boolean default false,
  published_by text default 'Dean of Academic Affairs',
  published_at timestamptz default now()
);

alter table college_notices enable row level security;

drop policy if exists "Anyone can read college notices" on college_notices;
create policy "Anyone can read college notices" on college_notices
  for select using (true);
