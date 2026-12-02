-- Atomically marks unnotified priority rows as notified and returns them as alerts.
-- Data-modifying statements must live in WITH clauses (not in FROM subqueries), so each
-- UPDATE ... RETURNING is one atomic statement and overlapping checker runs cannot claim the same row.
create or replace function claim_priority_alerts()
returns table (kind text, title text, body text, url text)
language sql
as $$
  with p as (
    update postings
    set notified_at = now()
    where is_priority and notified_at is null
    returning title, location, url
  ),
  c as (
    update portal_changes
    set notified_at = now()
    where is_priority and notified_at is null
    returning portal_id, after_snippet
  )
  select 'posting'::text, p.title, coalesce(p.location, '')::text, p.url from p
  union all
  select 'portal'::text, 'Portal changed'::text, c.after_snippet, pt.url
  from c join portals pt on pt.id = c.portal_id;
$$;
