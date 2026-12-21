# Kelola Data

The admin catalog at `/profile/kelola-data` manages Data Explorer records. The existing `/profile/data` upload and publication workflow is independent. See [the operator guide](MANUAL_PENGGUNA.md#9-kelola-data-visualisasi).

## Database rollout

1. Use a Supabase project with the existing 14 Explorer tables, their UUID primary keys, the `kkpd` and `subwpp` lookups, `users` and `activity_logs`. The older migrations alone do not create the Explorer source tables.
2. Back up the database and test [the migration](migrations/20261221000000_explorer_management.sql) on a staging copy. Run the full SQL file in the Supabase SQL Editor as the database owner, then deploy the app. The SQL runs in one transaction. It adds a revision column and trigger on each source and revokes direct insert, update, delete and truncate from browser roles. Existing read policies stay in place. Check any external writers before rollout.
3. Keep `SUPABASE_SERVICE_ROLE_KEY` server-side. The API uses the same Supabase configuration as the existing admin endpoints. Check that `select count(*) from public.explorer_policy` returns 14 and that a non-admin request to `/api/kelola-data/perikanan-budidaya` returns 403.
4. On staging, add a test record, export it, edit it and verify the old export is rejected. Check the public page after moving the row to Sampah and again after restoring it. Check both Riwayat and Log Aktivitas. Moving a row to Sampah archives its full contents separately so chart functions read only active records. Ecology keeps its existing offline CSV snapshots during database outages. Refresh those snapshots separately when publishing survey revisions.

## Optional review and permissions

All admins can write by default and changes take effect immediately. For a source requiring a second admin, set its database policy before allowing edits. For example, to require review of Mangrove surveys, run

```sql
update public.explorer_policy
set requires_review = true
where source = 'ekologi_mangrove';
```

The `writers` and `reviewers` columns accept arrays of admin UUIDs. A null list allows every admin and an empty list allows none. Keep a separate reviewer available. Changing these lists does not grant any non-admin access. Pending batches stay separate from the published records until approved. Reject a stale batch and resubmit from the current version.

The registry in `lib/data-management/registry.ts` defines the editable fields, filters and duplicate keys. Verify those keys with the dataset owner before bulk loading. Length Frequency permits repeated measurements and uses the exported ID and revision for updates.
