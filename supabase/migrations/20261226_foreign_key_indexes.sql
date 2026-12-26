-- Indexes for every foreign key the Supabase performance check flagged (26 Dec 2026).
-- Keeps joins and deletes fast as data grows. Indexes only: no data changes.
create index if not exists admin_audit_log_admin_idx on public.admin_audit_log (admin_id);
create index if not exists appointments_booked_by_idx on public.appointments (booked_by);
create index if not exists appointments_kiosk_idx on public.appointments (kiosk_id);
create index if not exists clinical_incidents_appointment_idx on public.clinical_incidents (appointment_id);
create index if not exists clinical_incidents_handled_by_idx on public.clinical_incidents (handled_by);
create index if not exists clinical_incidents_reported_by_idx on public.clinical_incidents (reported_by);
create index if not exists complaints_appointment_idx on public.complaints (appointment_id);
create index if not exists complaints_handled_by_idx on public.complaints (handled_by);
create index if not exists complaints_refund_payment_idx on public.complaints (refund_payment_id);
create index if not exists complaints_user_idx on public.complaints (user_id);
create index if not exists deletion_requests_handled_by_idx on public.deletion_requests (handled_by);
create index if not exists hub_receipts_appointment_idx on public.hub_receipts (appointment_id);
create index if not exists hub_receipts_operator_idx on public.hub_receipts (operator_id);
create index if not exists hub_receipts_organisation_idx on public.hub_receipts (organisation_id);
create index if not exists hub_receipts_patient_idx on public.hub_receipts (patient_id);
create index if not exists hub_receipts_payment_idx on public.hub_receipts (payment_id);
create index if not exists platform_settings_updated_by_idx on public.platform_settings (updated_by);
create index if not exists profiles_consent_witness_idx on public.profiles (consent_witness);
create index if not exists profiles_registered_at_kiosk_idx on public.profiles (registered_at_kiosk);
create index if not exists provider_invites_created_by_idx on public.provider_invites (created_by);
create index if not exists settlements_created_by_idx on public.settlements (created_by);
create index if not exists settlements_doctor_idx on public.settlements (doctor_id);
create index if not exists visit_feedback_doctor_idx on public.visit_feedback (doctor_id);
create index if not exists visit_feedback_patient_idx on public.visit_feedback (patient_id);
create index if not exists vitals_recorded_by_idx on public.vitals (recorded_by);
