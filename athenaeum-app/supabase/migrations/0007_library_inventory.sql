begin;

-- The server supplies validated rows, never arbitrary catalogue columns.
-- Only a reviewed, unchanged plan can reach the two insert statements.
create function public.library_inventory(
  p_actor uuid, p_rows jsonb, p_expected text default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  plan jsonb;
  problems jsonb;
  revision text;
  added integer;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    return jsonb_build_object('state', 'forbidden');
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    return jsonb_build_object('state', 'invalid');
  end if;
  if jsonb_array_length(p_rows) not between 1 and 200 or
     (select count(distinct r->>'accession') from jsonb_array_elements(p_rows) r) <> jsonb_array_length(p_rows)
  then return jsonb_build_object('state', 'invalid'); end if;

  if p_expected is not null then
    -- Serialize imports, without blocking readers, holds or returns.
    perform pg_advisory_xact_lock(hashtextextended('athenaeum.library.inventory', 0));
    perform 1 from public.profiles where id = p_actor and role = 'admin' for share;
    if not found then return jsonb_build_object('state', 'forbidden'); end if;
  end if;

  with incoming as (
    select * from jsonb_to_recordset(p_rows) as r(
      line int, accession text, book_id uuid, isbn text, isbn10 text, title text,
      authors text, category text, course_code text, call_no text, rack text
    )
  ), identities as materialized (
    select i.line, n.code
    from incoming i
    cross join lateral (values (i.isbn), (i.isbn10)) n(code)
    where i.book_id is null and n.code is not null
  ), matches as (
    -- Legacy catalogue identifiers may contain spaces or hyphens.
    select i.line, b.id
    from incoming i join public.library_books b on b.id = i.book_id
    union all
    select i.line, b.id
    from identities i join public.library_books b on upper(translate(b.isbn, ' -', '')) = i.code
  ), resolved as (
    select i.*, b.id as matched_id, c.book_id as registered_id,
      case
        when m.matches > 1 then 'Multiple catalogue titles match this ISBN. Choose a title by name.'
        when i.book_id is not null and b.id is null then 'Title no longer exists. Choose another title.'
        when i.book_id is null and (i.isbn is null or i.title is null or i.authors is null or i.category is null)
          then 'Enter a complete print edition.'
        when c.book_id is not null and c.book_id is distinct from b.id
          then 'This copy number belongs to another title.'
        when i.course_code is not null and not exists (
          select 1 from public.subjects where code = i.course_code
        ) then 'Unknown course code. Use the exact campus code or leave it blank.'
        when b.id is not null and i.book_id is null and
          (i.title, i.authors, i.category, i.course_code, i.call_no, i.rack) is distinct from
          (b.title, b.authors, b.category, b.course_code, b.call_no, b.rack)
          then 'This ISBN has different catalogue details. Check the edition or select the existing title.'
      end as problem,
      case when b.id is null then
        jsonb_build_object('title', i.title, 'authors', i.authors, 'category', i.category,
          'isbn', i.isbn, 'course_code', i.course_code, 'call_no', i.call_no, 'rack', i.rack)
      else
        jsonb_build_object('title', b.title, 'authors', b.authors, 'category', b.category,
          'isbn', b.isbn, 'course_code', b.course_code, 'call_no', b.call_no, 'rack', b.rack)
      end as edition
    from incoming i
    left join (
      select line, count(*) as matches, (array_agg(id))[1] as id from matches group by line
    ) m on m.line = i.line
    left join public.library_books b on b.id = m.id
    left join public.library_copies c on c.accession = i.accession
  )
  select jsonb_agg(edition || jsonb_build_object(
      'line', line, 'accession', accession, 'book_id', matched_id,
      'action', case when registered_id is not null then 'skip'
                     when matched_id is null then 'create' else 'add' end
    ) order by line),
    jsonb_agg(jsonb_build_object('line', line, 'problem', problem) order by line)
      filter (where problem is not null)
    into plan, problems from resolved;

  if problems is not null then
    return jsonb_build_object('state', 'issues', 'issues', problems);
  end if;
  revision := encode(sha256(convert_to(jsonb_build_array(p_actor, plan)::text, 'UTF8')), 'hex');
  if p_expected is null then
    return jsonb_build_object('state', 'review', 'revision', revision, 'entries', plan);
  elsif p_expected <> revision then
    return jsonb_build_object('state', 'changed');
  end if;

  -- Insert each new edition once. Existing catalogue metadata and all
  -- circulation fields stay untouched, even when a file is imported again.
  insert into public.library_books(isbn, title, authors, category, course_code, call_no, rack)
    select distinct isbn, title, authors, category, course_code, call_no, rack
    from jsonb_to_recordset(plan) as e(
      action text, isbn text, title text, authors text, category text, course_code text, call_no text, rack text
    ) where action = 'create';

  insert into public.library_copies(accession, book_id)
    select e.accession, coalesce(e.book_id, b.id)
    from jsonb_to_recordset(plan) as e(action text, accession text, book_id uuid, isbn text)
    left join public.library_books b on e.action = 'create' and b.isbn = e.isbn
    where e.action <> 'skip';
  get diagnostics added = row_count;
  return jsonb_build_object('state', 'applied', 'added', added);
exception
  -- A competing insert outside the importer rolls back the entire batch.
  when unique_violation or foreign_key_violation then
    return jsonb_build_object('state', 'changed');
end;
$$;

revoke execute on function public.library_inventory(uuid,jsonb,text) from public, anon, authenticated;
grant execute on function public.library_inventory(uuid,jsonb,text) to service_role;

commit;
