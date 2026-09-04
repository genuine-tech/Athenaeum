-- Athenaeum Database Schema (§33 MASTER_BUILD_SPEC)
-- Run this in Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

-- 1. Enable pgvector extension
create extension if not exists vector;

-- ══════════════════════════════════════
-- 2. PROFILES TABLE & POLICIES
-- ══════════════════════════════════════
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text check (role in ('student','faculty','admin')) default 'student',
  department text,
  semester int,
  created_at timestamptz default now()
);

alter table profiles enable row level security;

drop policy if exists "Users can read all profiles" on profiles;
create policy "Users can read all profiles" on profiles
  for select using (true);

drop policy if exists "Users can update own profile" on profiles;
create policy "Users can update own profile" on profiles
  for update using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on profiles;
create policy "Users can insert own profile" on profiles
  for insert with check (auth.uid() = id);

-- Auto-create profile trigger on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'student')
  )
  on conflict (id) do update
  set full_name = coalesce(excluded.full_name, profiles.full_name),
      role = coalesce(excluded.role, profiles.role);
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ══════════════════════════════════════
-- 3. SUBJECTS TABLE & POLICIES
-- ══════════════════════════════════════
create table if not exists subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  department text,
  semester int,
  created_by uuid references profiles(id),
  created_at timestamptz default now()
);

alter table subjects enable row level security;

drop policy if exists "Anyone can read subjects" on subjects;
create policy "Anyone can read subjects" on subjects
  for select using (true);

drop policy if exists "Faculty/admin can create subjects" on subjects;
create policy "Faculty/admin can create subjects" on subjects
  for insert with check (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('faculty', 'admin')
    )
  );

-- ══════════════════════════════════════
-- 4. RESOURCES TABLE & POLICIES
-- ══════════════════════════════════════
create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid references profiles(id),
  subject_id uuid references subjects(id),
  title text not null,
  resource_type text check (resource_type in ('notes','question_paper','syllabus','ppt','assignment','reference','other')),
  academic_year text,
  file_url text not null,
  file_type text,
  ai_summary text,
  ai_tags text[],
  ai_confidence numeric,
  is_academic_content boolean default true,
  status text check (status in ('processing','ready','needs_review','pending_approval','flagged','archived')) default 'processing',
  freshness_score numeric default 1.0,
  duplicate_of uuid references resources(id),
  supersedes_resource_id uuid references resources(id),
  approved_by uuid references profiles(id),
  approved_at timestamptz,
  upvotes int default 0,
  downvotes int default 0,
  created_at timestamptz default now()
);

alter table resources enable row level security;

drop policy if exists "Anyone can read ready resources" on resources;
create policy "Anyone can read ready resources" on resources
  for select using (
    status = 'ready'
    or status = 'archived'
    or uploader_id = auth.uid()
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role in ('faculty', 'admin')
    )
  );

drop policy if exists "Authenticated users can upload" on resources;
create policy "Authenticated users can upload" on resources
  for insert with check (auth.uid() = uploader_id);

drop policy if exists "Service role can update resources" on resources;
create policy "Service role can update resources" on resources
  for update using (true);

-- ══════════════════════════════════════
-- 5. RESOURCE CHUNKS (pgvector)
-- ══════════════════════════════════════
create table if not exists resource_chunks (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references resources(id) on delete cascade,
  chunk_index int,
  content text,
  embedding vector(768)
);

create index if not exists idx_resource_chunks_embedding 
  on resource_chunks using hnsw (embedding vector_cosine_ops);

alter table resource_chunks enable row level security;

drop policy if exists "Anyone can read chunks" on resource_chunks;
create policy "Anyone can read chunks" on resource_chunks
  for select using (true);

drop policy if exists "Service role can insert chunks" on resource_chunks;
create policy "Service role can insert chunks" on resource_chunks
  for insert with check (true);

-- ══════════════════════════════════════
-- 6. CHAT SESSIONS & MESSAGES
-- ══════════════════════════════════════
create table if not exists chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  subject_id uuid references subjects(id),
  created_at timestamptz default now()
);

alter table chat_sessions enable row level security;

drop policy if exists "Users can read own sessions" on chat_sessions;
create policy "Users can read own sessions" on chat_sessions
  for select using (auth.uid() = user_id);

drop policy if exists "Users can create sessions" on chat_sessions;
create policy "Users can create sessions" on chat_sessions
  for insert with check (auth.uid() = user_id);

create table if not exists chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references chat_sessions(id) on delete cascade,
  role text check (role in ('user','assistant')),
  content text,
  cited_resource_ids uuid[],
  created_at timestamptz default now()
);

alter table chat_messages enable row level security;

drop policy if exists "Users can read own messages" on chat_messages;
create policy "Users can read own messages" on chat_messages
  for select using (
    exists (
      select 1 from chat_sessions
      where chat_sessions.id = chat_messages.session_id
      and chat_sessions.user_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own messages" on chat_messages;
create policy "Users can insert own messages" on chat_messages
  for insert with check (
    exists (
      select 1 from chat_sessions
      where chat_sessions.id = chat_messages.session_id
      and chat_sessions.user_id = auth.uid()
    )
  );

-- ══════════════════════════════════════
-- 7. RESOURCE FEEDBACK (votes)
-- ══════════════════════════════════════
create table if not exists resource_feedback (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references resources(id) on delete cascade,
  user_id uuid references profiles(id),
  vote text check (vote in ('up','down')),
  created_at timestamptz default now(),
  unique (resource_id, user_id)
);

alter table resource_feedback enable row level security;

drop policy if exists "Users can read all feedback" on resource_feedback;
create policy "Users can read all feedback" on resource_feedback
  for select using (true);

drop policy if exists "Users can insert own feedback" on resource_feedback;
create policy "Users can insert own feedback" on resource_feedback
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own feedback" on resource_feedback;
create policy "Users can update own feedback" on resource_feedback
  for update using (auth.uid() = user_id);

-- ══════════════════════════════════════
-- 8. GENERATED AIDS
-- ══════════════════════════════════════
create table if not exists generated_aids (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references resources(id) on delete cascade,
  aid_type text check (aid_type in ('summary','quiz','flashcards')),
  content jsonb,
  created_at timestamptz default now()
);

alter table generated_aids enable row level security;

drop policy if exists "Anyone can read aids" on generated_aids;
create policy "Anyone can read aids" on generated_aids
  for select using (true);

drop policy if exists "Service role can insert aids" on generated_aids;
create policy "Service role can insert aids" on generated_aids
  for insert with check (true);

-- ══════════════════════════════════════
-- 9. HELPER FUNCTION: Semantic vector search
-- ══════════════════════════════════════
create or replace function match_resource_chunks(
  query_embedding vector(768),
  match_threshold float default 0.5,
  match_count int default 10,
  filter_subject_id uuid default null
)
returns table (
  id uuid,
  resource_id uuid,
  chunk_index int,
  content text,
  similarity float
)
language sql stable
as $$
  select
    resource_chunks.id,
    resource_chunks.resource_id,
    resource_chunks.chunk_index,
    resource_chunks.content,
    1 - (resource_chunks.embedding <=> query_embedding) as similarity
  from resource_chunks
  inner join resources on resources.id = resource_chunks.resource_id
  where
    resources.status = 'ready'
    and (filter_subject_id is null or resources.subject_id = filter_subject_id)
    and 1 - (resource_chunks.embedding <=> query_embedding) > match_threshold
  order by resource_chunks.embedding <=> query_embedding
  limit match_count;
$$;

-- ══════════════════════════════════════
-- 10. STORAGE BUCKET CONFIGURATION
-- ══════════════════════════════════════
insert into storage.buckets (id, name, public)
values ('resources', 'resources', true)
on conflict (id) do update set public = true;

drop policy if exists "Public Access" on storage.objects;
create policy "Public Access"
  on storage.objects for select
  using ( bucket_id = 'resources' );

drop policy if exists "Authenticated users can upload" on storage.objects;
create policy "Authenticated users can upload"
  on storage.objects for insert
  with check ( bucket_id = 'resources' and auth.role() = 'authenticated' );

drop policy if exists "Users can update own files" on storage.objects;
create policy "Users can update own files"
  on storage.objects for update
  using ( bucket_id = 'resources' and auth.uid() = owner );

drop policy if exists "Users can delete own files" on storage.objects;
create policy "Users can delete own files"
  on storage.objects for delete
  using ( bucket_id = 'resources' and auth.uid() = owner );

-- ══════════════════════════════════════
-- 11. SEED: Default subjects (§46)
-- ══════════════════════════════════════
insert into subjects (name, code, department, semester) values
  ('Data Structures', 'DS101', 'Computer Engineering', 3),
  ('Database Management Systems', 'DBMS201', 'Computer Engineering', 4),
  ('Computer Networks', 'CN301', 'Computer Engineering', 5),
  ('Operating Systems', 'OS202', 'Computer Engineering', 4),
  ('Machine Learning', 'ML401', 'Computer Engineering', 7)
on conflict do nothing;
