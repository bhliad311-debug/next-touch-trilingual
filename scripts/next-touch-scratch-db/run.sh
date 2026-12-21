#!/bin/bash
# Scratch check only. Starts a throwaway PostgreSQL under /tmp on loopback, applies every repository migration (plus an
# optional draft given as $3), and serves it through PostgREST and gateway.ts. Not the disposable stack and not baseline
# evidence: accounts and tokens are stand-ins. Usage: run.sh <postgres bin dir> <postgrest binary> [draft.sql]
set -euo pipefail
PG=$1; PGREST=$2; DRAFT=${3:-}; D=/tmp/ntpg; REPO=$(cd "$(dirname "$0")/../.." && pwd)
# Never take over an existing scratch directory or kill a process by name.
mkdir -m 700 "$D" || { echo 'scratch directory already exists; refusing takeover' >&2; exit 1; }
printf '%s' "${NT_REHEARSAL_ID:-manual}" > "$D/run-id"
chown nobody "$D"
runuser -u nobody -- $PG/initdb -D $D/data -U postgres -A trust >/dev/null
runuser -u nobody -- $PG/pg_ctl -D $D/data -o "-c listen_addresses=127.0.0.1 -p 55439 -k $D" -l $D/log -w start >/dev/null
P="env -i PATH=$PATH PGSSLMODE=disable $PG/psql -h 127.0.0.1 -p 55439 -U postgres -d postgres -v ON_ERROR_STOP=1 -q"; echo "$P" > $D/psql.cmd
$P <<'SQL'
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE authenticator LOGIN NOINHERIT; GRANT anon, authenticated, service_role TO authenticator;
CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
CREATE TABLE auth.users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE, password text, raw_user_meta_data jsonb DEFAULT '{}', created_at timestamptz DEFAULT now(), email_confirmed_at timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (nullif(current_setting('request.jwt.claims', true),'')::jsonb->>'sub')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true),'')::jsonb->>'role' $$;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
SQL
for f in $(ls $REPO/drizzle/migrations/*.sql | sort); do sed 's/--> statement-breakpoint//' $f | $P -1 -f - >/dev/null 2>$D/err || { echo "FAILED $f"; head -5 $D/err; exit 1; }; done
[ -n "$DRAFT" ] && $P -1 -f "$DRAFT"
$P -c "INSERT INTO public.organizations(name) VALUES ('scratch fixture');"
head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > $D/secret
printf 'db-uri = "postgres://authenticator@127.0.0.1:55439/postgres?sslmode=disable"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "%s"\nserver-host = "127.0.0.1"\nserver-port = 55440\n' "$(cat $D/secret)" > $D/postgrest.conf
nohup env -i PATH=$PATH $PGREST $D/postgrest.conf > $D/postgrest.log 2>&1 &
echo $! > "$D/postgrest.pid"
nohup env -i PATH=$PATH HOME=/root NT_SCRATCH=$D bun $REPO/scripts/next-touch-scratch-db/gateway.ts > $D/gateway.log 2>&1 &
echo $! > "$D/gateway.pid"
for i in $(seq 1 40); do curl -sf http://127.0.0.1:55440/ -o /dev/null && test -s $D/keys.json && break; sleep 0.5; done
test -s "$D/keys.json"
kill -0 "$(cat "$D/postgrest.pid")" "$(cat "$D/gateway.pid")"
curl -sf http://127.0.0.1:55440/ -o /dev/null
cat > $D/setup.ts <<'TS'
import { readFileSync } from 'node:fs';
export default function setup(project: { provide: (k: string, v: unknown) => void }) { project.provide('nextTouchDbTarget', JSON.parse(readFileSync('/tmp/ntpg/keys.json', 'utf8'))); }
TS
cat > $D/vitest.config.ts <<TS
export default { root: '$REPO', test: { environment: 'node', globals: true, globalSetup: ['$D/setup.ts'], include: (process.env.NT_FILES ?? '').split(','), fileParallelism: false, retry: 0 }, resolve: { alias: { '@': '$REPO/src' } } };
TS
echo "scratch database ready: $(ls $REPO/drizzle/migrations/*.sql | wc -l) migrations${DRAFT:+ + draft}"
