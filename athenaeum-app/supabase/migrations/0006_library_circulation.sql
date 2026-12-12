begin;

-- One row per title. An online edition does not imply physical stock.
create table public.library_books (
  id uuid primary key default gen_random_uuid(),
  title text not null check (btrim(title) <> ''),
  authors text not null check (btrim(authors) <> ''),
  category text not null check (btrim(category) <> ''),
  course_code text,
  isbn text unique,
  call_no text,
  rack text,
  read_url text unique check (read_url like 'https://%')
);

-- New references on every hold make actions on older loans harmless.
create table public.library_copies (
  accession text primary key check (btrim(accession) <> ''),
  book_id uuid not null references public.library_books(id),
  reader_id uuid references public.profiles(id) on delete set null,
  reference uuid unique,
  pickup_by timestamptz,
  due_on date,
  renewed boolean not null default false,
  unique (reader_id, book_id),
  check (reader_id is null or (reference is not null and
    ((pickup_by is not null and due_on is null and not renewed)
      or (pickup_by is null and due_on is not null))))
);
create index library_stock on public.library_copies(book_id);

alter table public.library_books enable row level security;
alter table public.library_copies enable row level security;
revoke all on public.library_books, public.library_copies from public, anon, authenticated;
grant select, insert, update, delete on public.library_books, public.library_copies to service_role;

-- One database snapshot. The application never receives other readers' identities.
create function public.library_snapshot(p_reader uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'catalog', coalesce((
      select jsonb_agg(to_jsonb(b) || jsonb_build_object(
        'total', stock.total, 'available', stock.available
      ) order by b.title, b.id)
      from public.library_books b
      cross join lateral (
        select count(*) as total,
          count(*) filter (where (reader_id is null and due_on is null) or pickup_by <= now()) as available
        from public.library_copies where book_id = b.id
      ) stock
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', reference, 'book', book_id, 'accession', accession,
        'pickup', pickup_by, 'due', due_on, 'renewed', renewed
      ) order by pickup_by, due_on, accession)
      from public.library_copies
      where reader_id = p_reader and (due_on is not null or pickup_by > now())
    ), '[]'::jsonb),
    'today', (now() at time zone 'Asia/Kolkata')::date
  );
$$;

create function public.library_action(
  p_reader uuid, p_action text, p_target uuid, p_accession text default null
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  item public.library_copies%rowtype;
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if p_reader is null or p_target is null then return 'invalid'; end if;
  if p_action = 'hold' then
    -- Serialize simultaneous holds by one reader and claims on one title.
    perform pg_advisory_xact_lock(hashtextextended(p_reader::text, 61));
    perform 1 from public.library_books where id = p_target for update;
    if not found then return 'unavailable'; end if;

    select * into item from public.library_copies
      where reader_id = p_reader and book_id = p_target for update;
    if found then
      if item.due_on is not null then return 'borrowed'; end if;
      if item.pickup_by > now() then return 'held'; end if;
    end if;
    if (select count(*) from public.library_copies
        where reader_id = p_reader and (due_on is not null or pickup_by > now())) >= 6
      then return 'limit'; end if;

    select * into item from public.library_copies
      where book_id = p_target and ((reader_id is null and due_on is null) or pickup_by <= now())
      order by (reader_id = p_reader) desc nulls last, accession limit 1 for update;
    if not found then return 'unavailable'; end if;
    update public.library_copies set reader_id = p_reader, reference = gen_random_uuid(),
      pickup_by = now() + interval '24 hours', due_on = null, renewed = false
      where accession = item.accession;
    return 'held';
  end if;

  if p_action in ('checkout', 'return') then
    if not exists (select 1 from public.profiles where id = p_reader and role in ('admin', 'faculty'))
      then return 'forbidden'; end if;
    select * into item from public.library_copies
      where reference = p_target and accession = p_accession and (reader_id is not null or due_on is not null) for update;
  else
    select * into item from public.library_copies
      where reference = p_target and reader_id = p_reader for update;
  end if;
  if not found or item.pickup_by <= now() then return 'stale'; end if;

  if p_action in ('checkout', 'return') and item.reader_id = p_reader then return 'forbidden'; end if;
  if p_action = 'checkout' and item.pickup_by is not null then
    update public.library_copies set pickup_by = null, due_on = today + 14
      where reference = p_target;
    return 'issued';
  elsif p_action = 'renew' and item.due_on is not null then
    if item.due_on < today then return 'overdue'; end if;
    if not item.renewed then
      update public.library_copies set due_on = due_on + 14, renewed = true
        where reference = p_target;
    end if;
    return 'renewed';
  elsif (p_action = 'cancel' and item.pickup_by is not null)
     or (p_action = 'return' and item.due_on is not null) then
    update public.library_copies set reader_id = null, reference = null, pickup_by = null,
      due_on = null, renewed = false where reference = p_target;
    return case when p_action = 'cancel' then 'cancelled' else 'returned' end;
  end if;
  return 'stale';
end;
$$;

revoke execute on function public.library_snapshot(uuid),
  public.library_action(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.library_snapshot(uuid),
  public.library_action(uuid, text, uuid, text) to service_role;

commit;
