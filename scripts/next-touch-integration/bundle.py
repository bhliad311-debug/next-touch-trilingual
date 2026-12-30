"""Stage 16B: the reviewable installation bundle. Builds docs/install/stage-16b/ from the 11 compatible drafts, in the
order chain.mjs installs them. Nothing here contacts a database. A bundle file is the draft's install section with only
its one top-level BEGIN; / COMMIT; removed (the migration tooling supplies the transaction) and one header line added;
rollback text is never part of it. Superseded proposals are refused by name.
  python3 -B scripts/next-touch-integration/bundle.py            # check: committed bundle == drafts, exit 1 on drift
  python3 -B scripts/next-touch-integration/bundle.py --write    # regenerate
  python3 -B scripts/next-touch-integration/bundle.py --installed  # additionally require all 11 files recorded as installed
Stage 17A: the repository journal may now also record the bundle. The check accepts 32 originals alone, or 32 originals
followed by an in-order prefix of the 11 bundle files; every recorded bundle file must be byte-identical to the bundle
(and so to its MANIFEST fingerprint), with continuous numbering and increasing timestamps. Anything else fails.
Changes recorded after the bundle are accepted only when listed in FOLLOW_UPS, in order, with the exact fingerprint."""
import hashlib, json, re, sys
from pathlib import Path
REPO = Path(__file__).resolve().parent.parent.parent
OUT = REPO / 'docs/install/stage-16b'
# (number the migration tooling is expected to assign, name to pass to it, source draft, bundle numbers it requires)
ORDER = [
    (32, 'beta_legal_receipts', 'sprint-17-legal-receipts.sql', []),
    (33, 'beta_invitations', 'beta-01-invitations.sql', []),
    (34, 'beta_family_access', 'beta-02a-family-access.sql', [32, 33]),
    (35, 'beta_family_eligibility', 'beta-02b-family-eligibility.sql', [34]),
    (36, 'beta_workout_assignments', 'beta-03-workout-assignments.sql', [35]),
    (37, 'beta_personal_entry', 'beta-08c-personal-entry.sql', [33, 34, 35, 36]),
    (38, 'beta_match_observations', 'beta-09-match-observations.sql', [35, 37]),
    (39, 'beta_jump_tests', 'beta-10-jump-tests.sql', [35]),
    (40, 'beta_session_tools', 'beta-11-session-tools.sql', [35]),
    (41, 'beta_athlete_card', 'beta-12-athlete-card.sql', [35, 36, 39]),
    (42, 'beta_youth_match', 'beta-15-youth-match.sql', [35, 38, 41]),
]
EXCLUDED = {
    'beta-04-youth-match-denial.sql': 'superseded by beta-15',
    'beta-07b-player-attempts.sql': 'superseded by beta-09 and beta-15; same table name, must never be installed with them',
    'beta-08a-match-privacy.sql': 'superseded by beta-15; same table names, must never be installed with it',
    'sprint-11-scalar-measurements.sql': 'superseded by beta-10',
    'sprint-09-owner-staff-scope.sql': 'not in the compatible chain',
    'sprint-10-owner-decisions.sql': 'not in the compatible chain',
    'selected-security-fixes.sql': 'already installed: byte-identical to drizzle/migrations/0027',
    'beta-06a-preflight-readonly.sql': 'read-only tool for the first five drafts; replaced by preflight-readonly.sql here',
}
sha = lambda b: hashlib.sha256(b if isinstance(b, bytes) else b.encode()).hexdigest()
TXN = re.compile(r'^(BEGIN|COMMIT|ROLLBACK|START TRANSACTION|SAVEPOINT\b.*|END);\s*$', re.I)

def forward(draft):
    """Install section, cut exactly where chain.mjs / lib.forward cut it."""
    assert draft not in EXCLUDED, draft
    text = (REPO / 'docs/drafts' / draft).read_text()
    marks = [i for i in (text.find('-- ROLLBACK'), text.find('-- Rollback for'), text.find('-- Rollback only')) if i >= 0]
    assert marks, draft + ': no rollback marker'
    return text[:min(marks)]

def body(draft):
    lines = forward(draft).split('\n'); ctl = [(i, l) for i, l in enumerate(lines) if TXN.match(l)]
    assert [l.strip().upper() for _, l in ctl] == ['BEGIN;', 'COMMIT;'], f'{draft}: unexpected transaction control {ctl}'
    kept = [l for i, l in enumerate(lines) if i not in (ctl[0][0], ctl[1][0])]
    out = '\n'.join(kept).rstrip('\n') + '\n'
    assert not re.search(r'^\s*DROP (TABLE|SCHEMA|COLUMN)|sandbox_exec|storage\.buckets|ALTER DATABASE', out, re.I | re.M), draft
    return out

N_ORIGINAL = 32
# Reviewed changes installed after the bundle: (number, name, sha256 of the installed file). Not part of the bundle or its MANIFEST.
FOLLOW_UPS = [
    (43, 'narrow_suspended_and_permission_reads', '78fa0d15cd6b9af6ad7d4734edb8c8c7444849449faa08a8456db4058262bc7a'),
    (44, 'beta_weekly_missions', 'f6f87a6e9224667fede39d3ec7334b8d280ca03cfc2263a3f421c7adbdf9af5d'),
    (45, 'staff_record_integrity', 'be9970db3bd57a1e80950722027705de10b4ee7abd8475cd7b2aae7ef0cb844b'),
    (46, 'beta_smart_training', 'd17bc24842ee075b1075e7104743e7da05191a4675c2bcdbbc31f353c07043e1'),
]
def journal(): return json.loads((REPO / 'drizzle/migrations/meta/_journal.json').read_text())['entries']
def ledger():
    """The 32 original changes only: (when, content fingerprint, tag). Bundle entries are checked by installed()."""
    j = journal(); assert len(j) >= N_ORIGINAL, len(j)
    return [(e['when'], sha((REPO / 'drizzle/migrations' / (e['tag'] + '.sql')).read_bytes()), e['tag']) for e in j[:N_ORIGINAL]]

def installed(files):
    """How many bundle files the journal records after the originals, and every way that record disagrees with the bundle."""
    j = journal(); extra = j[N_ORIGINAL:]; bad = []
    if [e['idx'] for e in j] != list(range(len(j))): bad.append('journal numbering is not continuous from 0')
    if any(b['when'] <= a['when'] for a, b in zip(j, j[1:])): bad.append('journal timestamps are not strictly increasing')
    later = extra[len(ORDER):]
    if len(later) > len(FOLLOW_UPS): bad.append(f'{len(later) - len(FOLLOW_UPS)} journal entries after the bundle are not reviewed follow-ups: ' + ', '.join(e['tag'] for e in later[len(FOLLOW_UPS):]))
    for e, (num, name, want) in zip(later, FOLLOW_UPS):
        tag = f'{num:04d}_{name}'; path = REPO / 'drizzle/migrations' / (tag + '.sql')
        if e['tag'] != tag or e['idx'] != num: bad.append(f"journal entry {e['idx']} is {e['tag']}, expected follow-up {tag}")
        elif not path.exists() or sha(path.read_bytes()) != want: bad.append(f'{tag}.sql: missing or differs from the reviewed follow-up fingerprint')
    manifest = {m['file']: m for m in json.loads(files['MANIFEST.json'])['install']}
    for e, (num, name, _, _) in zip(extra, ORDER):
        fn = f'{num:04d}_{name}.sql'
        if e['tag'] + '.sql' != fn: bad.append(f"journal entry {e['idx']} is {e['tag']}, expected {fn[:-4]}"); continue
        path = REPO / 'drizzle/migrations' / fn
        if not path.exists(): bad.append(f'{fn}: recorded in the journal but the file is missing'); continue
        got = sha(path.read_bytes())
        if got != manifest[fn]['file_sha256'] or path.read_bytes() != files[fn].encode(): bad.append(f'{fn}: installed copy {got[:16]} differs from the bundle {manifest[fn]["file_sha256"][:16]}')
    recorded = {e['tag'] + '.sql' for e in j}
    stray = sorted(q.name for q in (REPO / 'drizzle/migrations').glob('*.sql') if q.name not in recorded)
    if stray: bad.append('migration files the journal does not list: ' + ', '.join(stray))
    return min(len(extra), len(ORDER)), bad

def build():
    files = {}; manifest = []
    for i, (num, name, draft, req) in enumerate(ORDER, 1):
        src = (REPO / 'docs/drafts' / draft).read_bytes()
        head = f'-- NEXT TOUCH · Stage 16B install bundle {i:02d}/11 · reviewed install copy of docs/drafts/{draft} (sha256 {sha(src)[:16]}). The draft header below is historical; release gates stay off.\n'
        fn = f'{num:04d}_{name}.sql'; files[fn] = head + body(draft)
        manifest.append({'order': i, 'file': fn, 'migration_name': name, 'draft': draft, 'draft_sha256': sha(src), 'file_sha256': sha(files[fn]), 'requires': [f'{r:04d}' for r in req]})
    led = ledger(); assert len(led) == N_ORIGINAL, len(led)
    files['MANIFEST.json'] = json.dumps({'stage': '16B', 'original_migrations': len(led), 'last_original': led[-1][2], 'install': manifest, 'excluded': EXCLUDED}, indent=1) + '\n'
    pre = OUT / 'preflight-readonly.sql'
    if pre.exists():
        t = pre.read_text(); a, b = t.index('-- LEDGER:BEGIN'), t.index('-- LEDGER:END')
        rows = ',\n'.join(f" ({w},'{h}')" for w, h, _ in led)
        files['preflight-readonly.sql'] = t[:a] + '-- LEDGER:BEGIN generated by bundle.py from the repository journal; do not edit by hand\nexpected(w, h) AS (VALUES\n' + rows + '),\n' + t[b:]
    return files

if __name__ == '__main__':
    files = build()
    if '--write' in sys.argv:
        for n, c in files.items(): (OUT / n).write_text(c)
        print('written', len(files), 'files to', OUT.relative_to(REPO))
    drift = [n for n, c in files.items() if not (OUT / n).exists() or (OUT / n).read_text() != c]
    extra = sorted(p.name for p in OUT.glob('*.sql') if p.name not in files)
    print('bundle', 'DRIFT ' + ', '.join(drift) if drift else 'matches the drafts', '| unexpected files:', extra or 'none')
    count, bad = installed(files)
    if '--installed' in sys.argv and count != len(ORDER): bad.append(f'only {count} of {len(ORDER)} bundle files are recorded as installed')
    state = 'not installed' if count == 0 else f'installed {count} of {len(ORDER)}' + (' in order' if count < len(ORDER) else '')
    after = max(len(journal()) - N_ORIGINAL - len(ORDER), 0)
    if after: state += f' + {after} reviewed follow-up' + ('s' if after > 1 else '')
    print(f'repository record: {N_ORIGINAL} originals + {state}', '| fingerprints:', 'MISMATCH' if bad else 'all match')
    for b in bad: print('  STOP:', b)
    sys.exit(1 if drift or extra or bad else 0)
