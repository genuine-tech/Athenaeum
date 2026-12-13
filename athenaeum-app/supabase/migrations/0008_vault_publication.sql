begin;
set local search_path = public, extensions;

-- A reviewer and a background worker must never publish the same upload twice.
create or replace function public.publish_vault_resource(
  target_id uuid, metadata jsonb, passages jsonb, reviewer_id uuid default null
) returns boolean
language plpgsql security invoker
set search_path = public, extensions
as $$
declare
  item resources%rowtype;
  duplicate_id uuid;
  first_vector vector(768);
begin
  if reviewer_id is not null and not exists (
    select 1 from profiles where id = reviewer_id and role in ('faculty','admin')
  ) then
    raise insufficient_privilege;
  end if;

  -- Serialize only the short publication transaction, after all Gemini calls.
  perform pg_advisory_xact_lock(hashtext('athenaeum.vault.publish'));
  select * into item from resources where id = target_id for update;
  if not found or item.status is null or
     (reviewer_id is null and item.status <> 'processing') or
     (reviewer_id is not null and item.status not in ('needs_review','pending_approval')) then
    return false;
  end if;

  if jsonb_typeof(passages) is distinct from 'array' or jsonb_array_length(passages) = 0 then
    raise exception 'Missing search passages';
  end if;
  if exists (
    select 1 from jsonb_array_elements(passages) p
    where nullif(trim(p->>'content'), '') is null
       or jsonb_typeof(p->'embedding') is distinct from 'array'
       or vector_norm((p->>'embedding')::vector(768)) = 0
  ) then
    raise exception 'Invalid search passage';
  end if;

  item.subject_id := coalesce(item.subject_id, (metadata->>'subject_id')::uuid);
  if item.supersedes_resource_id is not null then
    update resources set freshness_score = 0.3
    where id = item.supersedes_resource_id and subject_id = item.subject_id and status = 'ready';
    if not found then
      item.supersedes_resource_id := null;
    end if;
  end if;

  first_vector := (passages->0->>'embedding')::vector(768);
  select c.resource_id into duplicate_id
  from resource_chunks c join resources r on r.id = c.resource_id
  where r.status = 'ready' and r.id is distinct from item.supersedes_resource_id
    and c.embedding <=> first_vector < 0.1
  order by c.embedding <=> first_vector, r.created_at, r.id
  limit 1;

  delete from resource_chunks where resource_id = target_id;
  insert into resource_chunks(resource_id, chunk_index, content, embedding)
  select target_id, position - 1, part->>'content', (part->>'embedding')::vector(768)
  from jsonb_array_elements(passages) with ordinality as parts(part, position);

  update resources set
    status = 'ready', subject_id = item.subject_id,
    resource_type = metadata->>'resource_type', academic_year = metadata->>'academic_year',
    ai_summary = metadata->>'ai_summary',
    ai_tags = array(select jsonb_array_elements_text(metadata->'ai_tags')),
    ai_confidence = (metadata->>'ai_confidence')::numeric,
    is_academic_content = (metadata->>'is_academic_content')::boolean,
    approved_by = reviewer_id, approved_at = case when reviewer_id is not null then now() end,
    supersedes_resource_id = item.supersedes_resource_id, duplicate_of = duplicate_id,
    freshness_score = case when duplicate_id is null then 1.0 else 0.5 end
  where id = target_id;
  return true;
end;
$$;

revoke execute on function public.publish_vault_resource(uuid,jsonb,jsonb,uuid)
from public, anon, authenticated;
grant execute on function public.publish_vault_resource(uuid,jsonb,jsonb,uuid) to service_role;
commit;
