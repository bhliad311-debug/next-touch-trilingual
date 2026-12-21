import { z } from 'zod';
import { attemptSchema, type Attempt, personalTotals } from './player-attempts';

// Transport is injected. No live RPC registration or browser persistence in this stage.
const id = z.string().uuid();
const revision = z.number().int().nonnegative();
const snapshot = z.object({ revision, matchRevision: revision, samples: z.array(attemptSchema) }).strict();
const receipt = z.object({ id, revision }).strict();
type Snapshot = z.infer<typeof snapshot>;
type Observation = { participantId: string; setId: string; skill: Attempt['skill']; result: Attempt['result']; area: Attempt['area'] };
type Change = { target?: string; sample: Observation } | { target: string; sample: null };
export type ObservationRequest = Readonly<{
  _match: string; _op: string; _expected: number; _match_revision: number; _target: string | null;
  _set: string | null; _participant: string | null; _skill: string | null; _result: string | null; _area: string | null;
}>;
export type ObservationTransport = {
  read: (match: string) => Promise<unknown>;
  write: (request: ObservationRequest) => Promise<unknown>;
};

export function observationSession(teamId: string, matchId: string, port: ObservationTransport) {
  id.parse(teamId);
  id.parse(matchId);
  let current: Snapshot | null = null;
  let pending: ObservationRequest | null = null;
  let closed = false;
  let busy = false;

  async function exclusive<T>(work: () => Promise<T>) {
    if (closed || busy) throw new Error('Session unavailable');
    busy = true;
    try { return await work(); }
    finally { busy = false; }
  }
  async function reload(minimum: number) {
    current = null;
    const next = snapshot.parse(await port.read(matchId));
    if (closed || next.revision < minimum || next.samples.length > next.revision ||
        new Set(next.samples.map(row => row.id)).size !== next.samples.length ||
        next.samples.some(row => row.matchId !== matchId || row.teamId !== teamId))
      throw new Error('Invalid observation snapshot');
    current = next;
    pending = null;
    return snapshot.parse(next);
  }
  async function send(request: ObservationRequest) {
    pending = request;
    current = null;
    const saved = receipt.parse(await port.write(request));
    if (closed || saved.id !== (request._target ?? request._op) || saved.revision !== request._expected + 1)
      throw new Error('Observation receipt mismatch');
    return reload(saved.revision);
  }
  return {
    refresh: () => exclusive(() => reload(current?.revision ?? 0)),
    submit: (change: Change) => exclusive(async () => {
      if (!current || pending) throw new Error('Refresh or retry first');
      const { target, sample } = change;
      if (target !== undefined && !current.samples.some(row => row.id === target)) throw new Error('Unknown observation');
      return send(Object.freeze({
        _match: matchId, _op: crypto.randomUUID(), _expected: current.revision, _match_revision: current.matchRevision,
        _target: target === undefined ? null : id.parse(target), _set: sample ? id.parse(sample.setId) : null,
        _participant: sample ? id.parse(sample.participantId) : null, _skill: sample?.skill ?? null,
        _result: sample?.result ?? null, _area: sample ? String(sample.area) : null,
      }));
    }),
    retry: () => exclusive(async () => {
      if (!pending) throw new Error('No pending write');
      return send(pending);
    }),
    totals(athlete: string, skill: Attempt['skill']) {
      if (closed || !current) throw new Error('Refresh first');
      return personalTotals(current.samples, teamId, athlete, skill, new Set([matchId]));
    },
    close() { closed = true; current = null; pending = null; },
  };
}
