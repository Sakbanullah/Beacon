-- Beacon minimal schema: rollback.
-- Migration 001 (down)

drop policy if exists "deny authenticated activity_log" on activity_log;
drop policy if exists "deny anon activity_log" on activity_log;
drop policy if exists "deny authenticated bug_notes" on bug_notes;
drop policy if exists "deny anon bug_notes" on bug_notes;
drop policy if exists "deny authenticated bugs" on bugs;
drop policy if exists "deny anon bugs" on bugs;

drop table if exists activity_log;
drop table if exists bug_notes;
drop table if exists bugs;
