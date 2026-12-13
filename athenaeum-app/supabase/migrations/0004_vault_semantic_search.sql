-- One result per published resource. Apply subject and format before ranking.
begin;

create or replace function public.search_vault_resources(
  query_embedding vector(768),
  filter_subject_id uuid default null,
  filter_resource_type text default null
)
returns table (resource_id uuid, similarity double precision, matched_excerpt text)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with distances as materialized (
    select c.resource_id, c.id as chunk_id, c.chunk_index, c.content,
           c.embedding <=> query_embedding as distance
    from public.resource_chunks c
    join public.resources r on r.id = c.resource_id
    where r.status = 'ready'
      and c.embedding is not null
      and (filter_subject_id is null or r.subject_id = filter_subject_id)
      and (filter_resource_type is null or r.resource_type = filter_resource_type)
  ),
  best_per_resource as (
    select distinct on (d.resource_id) d.resource_id, d.distance, d.content
    from distances d
    where d.distance <= 0.55
    order by d.resource_id, d.distance, d.chunk_index, d.chunk_id
  )
  select b.resource_id, 1 - b.distance,
         left(regexp_replace(trim(b.content), '\s+', ' ', 'g'), 360)
  from best_per_resource b
  order by b.distance, b.resource_id
  limit 20;
$$;

revoke execute on function public.search_vault_resources(vector, uuid, text)
from public, anon, authenticated;
grant execute on function public.search_vault_resources(vector, uuid, text)
to service_role;

commit;
