// Instant per-component checks. Each one solves the *current* network's closed
// resistive paths; capacitors are open at DC. The probe is purely numerical
// (1 A injected, voltage read back), so no extra assumptions enter the model.
import {linear} from './physics';
import type {Network, Edge} from './physics';

export type Verdict = 'pass' | 'watch' | 'fail' | 'info';
export type Check = {id: string; title: string; verdict: Verdict; headline: string; detail: string};
export type BenchResult = {
  node: string;
  checks: Check[];
  rEq: number | null;
  tau: number | null;
  floating: boolean;
  openContacts: string[];
  closedContacts: string[];
};

export function fmtOhms(r: number | null): string {
  if (r === null) return '∞ (no path)';
  if (!Number.isFinite(r)) return '∞';
  if (r < 1e-3) return `${(r * 1e3).toPrecision(3)} mΩ`;
  if (r < 1) return `${r.toPrecision(3)} Ω`;
  if (r < 1e3) return `${r.toPrecision(3)} Ω`;
  if (r < 1e6) return `${(r / 1e3).toPrecision(3)} kΩ`;
  if (r < 1e9) return `${(r / 1e6).toPrecision(3)} MΩ`;
  if (r < 1e12) return `${(r / 1e9).toPrecision(3)} GΩ`;
  if (r < 1e15) return `${(r / 1e12).toPrecision(3)} TΩ`;
  return `${(r / 1e15).toPrecision(3)} PΩ`;
}

export function fmtTime(t: number | null): string {
  if (t === null || !Number.isFinite(t)) return 'never (no path)';
  if (t < 1e-3) return `${(t * 1e6).toPrecision(3)} µs`;
  if (t < 1) return `${(t * 1e3).toPrecision(3)} ms`;
  if (t < 120) return `${t.toPrecision(3)} s`;
  if (t < 7200) return `${(t / 60).toPrecision(3)} min`;
  if (t < 2.6e6) return `${(t / 3600).toPrecision(3)} h`;
  return `${(t / 86400).toPrecision(3)} days`;
}

const conductive = (e: Edge) => (e.kind === 'resistor' || e.kind === 'switch') && !e.open;

/** Equivalent resistance from `nodeId` to the fixed-voltage boundary.
 *  Returns null when the part has no closed conductive path (it floats). */
export function equivalentResistance(n: Network, nodeId: string): number | null {
  const start = n.nodes.find((x) => x.id === nodeId);
  if (!start) return null;
  if (start.fixed !== undefined) return 0; // an ideal source already pins this node

  // Walk only the conductively connected component; unrelated floating islands
  // would make the matrix singular without telling us anything.
  const seen = new Set<string>([nodeId]);
  const queue = [nodeId];
  let touchesFixed = false;
  while (queue.length) {
    const id = queue.pop()!;
    for (const e of n.edges) {
      if (!conductive(e)) continue;
      const other = e.a === id ? e.b : e.b === id ? e.a : null;
      if (!other) continue;
      const node = n.nodes.find((x) => x.id === other);
      if (!node) continue;
      if (node.fixed !== undefined) touchesFixed = true;
      else if (!seen.has(other)) {
        seen.add(other);
        queue.push(other);
      }
    }
  }
  if (!touchesFixed) return null; // the whole component floats

  const ids = [...seen].filter((id) => n.nodes.find((x) => x.id === id)?.fixed === undefined);
  const idx = new Map(ids.map((id, i) => [id, i]));
  const m = ids.length;
  const A = Array.from({length: m}, () => Array(m).fill(0));
  for (const e of n.edges) {
    if (!conductive(e)) continue;
    const g = 1 / e.value;
    const a = idx.get(e.a);
    const b = idx.get(e.b);
    if (a === undefined && b === undefined) continue;
    if (a !== undefined) A[a][a] += g;
    if (b !== undefined) A[b][b] += g;
    if (a !== undefined && b !== undefined) {
      A[a][b] -= g;
      A[b][a] -= g;
    }
    // A connection to a fixed node adds only its diagonal term (V_fixed = 0 for the probe).
  }
  const rhs = Array(m).fill(0);
  rhs[idx.get(nodeId)!] = 1; // 1 A test current
  try {
    const v = linear(A, rhs);
    const r = v[idx.get(nodeId)!];
    return Number.isFinite(r) && r >= 0 ? r : null;
  } catch {
    return null;
  }
}

export function bench(nodeId: string | undefined, n: Network): BenchResult | null {
  if (!nodeId) return null;
  const node = n.nodes.find((x) => x.id === nodeId);
  if (!node) return null;

  const mapped = n.edges.filter((e) => e.a === nodeId || e.b === nodeId);
  const openContacts = mapped.filter((e) => e.open).map((e) => e.id);
  const closedContacts = mapped.filter((e) => !e.open).map((e) => e.id);
  const rEq = equivalentResistance(n, nodeId);
  const floating = rEq === null;
  const tau = rEq !== null && Number.isFinite(rEq) && node.c > 0 ? rEq * node.c : null;
  const checks: Check[] = [];

  // 1) DC continuity to the fixed reference.
  if (node.fixed !== undefined) {
    checks.push({
      id: 'dc',
      title: 'Continuity to reference',
      verdict: 'pass',
      headline: 'This node is the fixed reference itself (0 Ω).',
      detail: `${nodeId} is held at ${node.fixed} V by definition, so it cannot float and any charge delivered here is absorbed immediately.`,
    });
  } else if (floating) {
    const reference = openContacts.length
      ? `${openContacts.length} of ${mapped.length} mapped contacts are open, so nothing reaches a fixed reference. Charge stays on this part until an event closes one — fine for an insulator, a problem for anything meant to be bonded.`
      : `All ${mapped.length} mapped contacts are closed, but this connected group never reaches a fixed-voltage node. Its voltage floats and only moves when charge is injected or another path closes — the normal state before a handrail or ground contact.`;
    checks.push({
      id: 'dc',
      title: 'Continuity to reference',
      verdict: 'watch',
      headline: mapped.length
        ? openContacts.length
          ? 'Floats: its contacts are open.'
          : 'Connected, but the whole group has no fixed reference.'
        : 'No electrical mapping at all.',
      detail: mapped.length
        ? reference
        : 'This part has no node in the network, so the solver treats it as unmapped. Nothing here is assumed to conduct.',
    });
  } else {
    const verdict: Verdict = rEq! < 1e6 ? 'pass' : rEq! < 1e12 ? 'watch' : 'fail';
    const word = rEq! < 1e3 ? 'solid short' : rEq! < 1e6 ? 'good bond' : rEq! < 1e9 ? 'resistive link' : rEq! < 1e12 ? 'weak leakage path' : 'effectively isolated';
    checks.push({
      id: 'dc',
      title: 'Continuity to reference',
      verdict,
      headline: `${word[0].toUpperCase()}${word.slice(1)}: ${fmtOhms(rEq)} to the fixed boundary.`,
      detail: 'Sum of every closed resistive path from this node to a fixed-voltage node, solved with the current element values. Only the model\u2019s assumed resistances are used — this is not a bench measurement.',
    });
  }

  // 2) What a 1 V test would drive through that path.
  checks.push({
    id: 'drive',
    title: '1 V test drive',
    verdict: floating ? 'watch' : 'pass',
    headline: floating ? 'No steady current: open circuit.' : `≈ ${(1 / rEq!).toExponential(2)} A would flow at 1 V.`,
    detail: floating
      ? 'With no path to a reference, a real tester would read open circuit — only a brief displacement current while the part charges.'
      : `Ohm\u2019s law on this path (I = V/R). A real continuity test drives a known current and measures the drop; this shows what the model predicts instead.`,
  });

  // 3) Charge decay for the part's own capacitance.
  checks.push({
    id: 'tau',
    title: 'Charge settling time',
    verdict: tau === null ? 'watch' : tau < 0.1 ? 'pass' : tau < 60 ? 'watch' : 'fail',
    headline: tau === null ? 'No reference path: charge cannot bleed away.' : `τ = R·C ≈ ${fmtTime(tau)} (≈95% gone in ${fmtTime(tau * 5)}).`,
    detail:
      tau === null
        ? `This node stores C = ${(node.c * 1e12).toPrecision(3)} pF but has no closed path, so there is no τ to report: the charge can only change when charge is injected or a path closes.`
        : `Uses this node\u2019s modelled capacitance C = ${(node.c * 1e12).toPrecision(3)} pF and the path resistance above. τ looks short if the path is weak but the capacitance is tiny, so read it with the continuity result.`,
  });

  // 4) Best case: what if every switch on the suit were closed?
  if (mapped.length) {
    const closure: Network = {...n, edges: n.edges.map((e) => (e.kind === 'switch' ? {...e, open: false} : e))};
    const rClosed = equivalentResistance(closure, nodeId);
    checks.push({
      id: 'closure',
      title: 'Best case, everything closed',
      verdict: rClosed === null ? 'watch' : 'info',
      headline:
        rClosed === null
          ? 'Still no path, even with every contact closed.'
          : `≈ ${fmtOhms(rClosed)} if every contact were closed.`,
      detail:
        'The same network with every switch forced closed. It shows the strongest continuity this design can reach with its current assumed resistances — an upper bound, not a prediction.',
    });
  }

  // 5) Which mapped contacts are currently broken.
  checks.push({
    id: 'contacts',
    title: 'Contact states',
    verdict: openContacts.length ? 'watch' : 'pass',
    headline: mapped.length ? `${closedContacts.length} closed · ${openContacts.length} open.` : 'No contacts mapped.',
    detail: mapped.length
      ? `${openContacts.length ? `Open: ${openContacts.join(', ')}. ` : ''}An open contact can hold voltage while carrying zero current, so "no current" does not mean "no charge".`
      : 'Nothing to open or close on this instance.',
  });

  return {node: nodeId, checks, rEq, tau, floating, openContacts, closedContacts};
}
