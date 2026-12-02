-- Spec §5.2: applications also track a deadline and a contact.
alter table applications
  add column deadline date,
  add column contact text not null default '';
