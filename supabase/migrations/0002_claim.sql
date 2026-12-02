-- Atomically marks unnotified priority rows as notified and returns them as alerts.
-- UPDATE ... RETURNING runs as one statement, so overlapping checker runs cannot claim the same row.
create or replace function claim_priority_alerts()
returns table (kind text, title text, body text, url text)
language sql
as $$
  select * from (
    select 'posting'::text as kind, p.title, coalesce(p.location, '') as body, p.url
    from (
      update postings
      set notified_at = now()
      where is_priority and notified_at is null
      returning title, location, url
    ) p
    union all
    select 'portal'::text, 'Portal changed'::text, pc.after_snippet, pt.url
    from (
      update portal_changes
      set notified_at = now()
      where is_priority and notified_at is null
      returning portal_id, after_snippet
    ) pc
    join portals pt on pt.id = pc.portal_id
  ) alerts;
$$;
