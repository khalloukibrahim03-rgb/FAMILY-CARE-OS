-- One scheduled medication occurrence can only be confirmed once, even if
-- two family members tap at the same time or a client retries after a timeout.
-- Ad-hoc logs (no schedule_id / scheduled_for) remain repeatable.
create unique index if not exists medication_logs_scheduled_occurrence_key
  on public.medication_logs (medication_id, schedule_id, scheduled_for)
  where schedule_id is not null and scheduled_for is not null;
