// Plain-language explanation for whatever the user has selected. Text only:
// every number here comes from the project's own network, never invented.
import type {Part, Package} from './model';
import type {Inspection, DetailKind} from './inspection';
import type {BenchResult} from './bench';
import {fmtOhms, fmtTime} from './bench';

export type Guidance = {kindLabel: string; what: string; role: string; watch: string; tryThis: string};

const KIND: Record<DetailKind, {label: string; what: string; watch: string}> = {
  suit: {
    label: 'Complete suit',
    what: 'The whole pressure garment plus everything mounted on it — the outer boundary of the electrical model.',
    watch: 'Charge can only leave the suit through the paths in the network — there is no air to carry it away.',
  },
  wrist: {
    label: 'Wrist disconnect',
    what: 'The rotating joint between the glove and the arm. The glove turns while the suit stays sealed.',
    watch: 'Every charge path between glove and arm crosses this joint, so the contacts here set how fast the two sides equalise.',
  },
  knee: {
    label: 'Knee joint',
    what: 'The knee assembly: garment layers, joint folds and the fabric between them.',
    watch: 'The model has no pressure solver, so contact pressure here is unknown and so is its effect on resistance.',
  },
  limb: {
    label: 'Sleeve / trouser section',
    what: 'A soft-garment limb section lying against the inner pressure layer.',
    watch: 'Layers are geometry only. No conduction between layers is implied unless the network says so.',
  },
  backpack: {
    label: 'Life-support backpack',
    what: 'The rear life-support shell and the modules mounted inside it.',
    watch: 'The shell is a mounting structure; only the electrical module has any relationship to the circuit, and that is designer-supplied.',
  },
  helmet: {
    label: 'Helmet / visor',
    what: 'The helmet shell, the clear visor and the neck ring that seals it to the torso.',
    watch: 'The visor is where sunlight ejects electrons, so it is usually the strongest charging surface on the suit.',
  },
  torso: {
    label: 'Torso and chest fittings',
    what: 'The hard upper torso, its garment layers and the chest attachment points.',
    watch: 'The torso is the electrical hub: most garment patches are referenced to it.',
  },
  boot: {
    label: 'Boot',
    what: 'The boot shell, sole and tread — the part that touches the ground.',
    watch: 'Ground contact is a prescribed switch, not a soil model. Lunar dust and vacuum arcs are unassessed.',
  },
  glove: {
    label: 'Glove',
    what: 'The glove and its finger layers — the part that actually touches handrails and tools.',
    watch: 'Charge accumulated on the glove reaches the suit through the wrist joint, so the wrist contacts matter for what happens at first touch.',
  },
  exterior: {
    label: 'Exterior surface',
    what: 'An outside surface of the suit. Only its exterior is modelled.',
    watch: 'No interior is available for this selection; nothing about buried parts is implied.',
  },
};

const SPECIFIC: [RegExp, string][] = [
  [/^ball-\d+$/, 'One ball in the wrist rotation bearing. Twelve balls share the load and form twelve parallel electrical paths.'],
  [/^spacer-\d+$/, 'A Teflon spacer between balls. Teflon is an insulator, so in this model the spacer carries no current — it only keeps the balls apart.'],
  [/^(inner|outer)$/, 'A bearing race: the machined ring the balls roll on. One race is fixed to the glove side, the other to the cuff side.'],
  [/^seal$/, 'The pressure seal at the wrist. It keeps the suit airtight; its electrical behaviour is not modelled.'],
  [/^cuff$/, 'The fabric cuff that joins the glove to the wrist ring.'],
  [/^bolt-\d+$/, 'A generic M6-style test fastener. It has two separate mating surfaces: head/washer on the plate, and shank against the cuff.'],
  [/^tip$/, 'The index fingertip contact pad. This is the surface that touches a handrail or tool first.'],
  [/^helmet-liner$/, 'The soft liner inside the helmet.'],
  [/^neck-interface$/, 'The neck ring where the helmet locks onto the torso.'],
  [/^pack-(frame|oxygen|fan|impeller|cooling|electrical)$/, 'An internal backpack module. These are illustrative interiors, not verified flight hardware.'],
  [/^chest-(fitting|attachment)$/, 'A chest attachment point for equipment or restraints.'],
  [/^[a-z]+-(palm|thumb|index|middle|ring|little)(-pad)?$/, 'A glove contact pad. Pads are where charge is exchanged with tools and handrails.'],
  [/^[a-z]+-(upper-arm|elbow|forearm|thigh|knee|shin)$/, 'An outer-garment patch over this limb section. These patches charge independently of the historic 200 pF benchmark.'],
  [/^[a-z]+-(sole|forefoot|heel)$/, 'A boot tread region. Contact with the regolith is a prescribed event, not a derived soil model.'],
];

const LABELS: [RegExp, string][] = [
  [/^ball-\d+$/, 'Bearing ball'],
  [/^spacer-\d+$/, 'Bearing spacer'],
  [/^bolt-\d+$/, 'Test fastener'],
  [/^(inner|outer)$/, 'Bearing race'],
  [/^seal$/, 'Wrist seal'],
  [/^cuff$/, 'Glove cuff'],
  [/^tip$/, 'Fingertip pad'],
  [/^helmet-liner$/, 'Helmet liner'],
  [/^neck-interface$/, 'Neck ring'],
  [/^pack-/, 'Backpack module'],
  [/^chest-/, 'Chest fitting'],
];

export function kindLabelFor(part: Part | undefined, inspection: Inspection): string {
  if (!part) return 'Not a physical part';
  return LABELS.find(([re]) => re.test(part.id))?.[1] ?? KIND[inspection.detailKind].label;
}

export function guidanceFor(part: Part | undefined, inspection: Inspection, result: BenchResult | null, pkg: Package, hasSample: boolean): Guidance {
  if (!part) {
    return {
      kindLabel: 'Not a physical part',
      what: 'the current selection has no matching physical instance — it may be a concept module or an imported-asset entry.',
      role: 'There is no geometry and no electrical node behind this selection, so nothing here can be tested as a component.',
      watch: 'Select a part in the Component tree to inspect and test it.',
      tryThis: 'Use the Component tree on the left.',
    };
  }
  const kind = KIND[inspection.detailKind];
  const specific = SPECIFIC.find(([re]) => re.test(part.id))?.[1];
  const what = `${specific ?? kind.what}`;
  const node = part.node;

  let role: string;
  if (!node) {
    role = 'This instance has no electrical node, so it is not part of the solved circuit. It is treated as an insulating body.';
  } else if (!result) {
    role = 'This instance has no electrical node in the current network.';
  } else if (result.floating) {
    const total = result.openContacts.length + result.closedContacts.length;
    role = result.openContacts.length
      ? `Mapped to node "${node}" with ${result.openContacts.length} of ${total} contacts open, so nothing reaches a fixed reference. Charge put on it stays until an event closes a path.`
      : `Mapped to node "${node}" with all ${total} contacts closed, but this connected group never reaches a fixed-voltage reference — so its voltage floats and can only change when charge is added or a path closes.`;
  } else {
    const parts: string[] = [`Wired to node "${node}" with ${result.closedContacts.length} closed contact${result.closedContacts.length === 1 ? '' : 's'}`];
    parts.push(`≈ ${fmtOhms(result.rEq)} to a fixed reference`);
    if (result.tau !== null) parts.push(`τ ≈ ${fmtTime(result.tau)} for its ${'own capacitance'}`);
    role = parts.join(', ') + '.';
  }

  const tryThis = !node
    ? 'Nothing to test electrically — switch to an instance that is mapped, or add a contact in the Network editor tab.'
    : result && result.floating
      ? 'Run the quick tests below, then close one of this part\u2019s contacts to watch the path appear.'
      : 'Run the quick tests below, then use Run full model to see the whole suit respond.';

  const watch = !node
    ? 'Nothing about charge is claimed for an unmapped part: it is outside the circuit, so the solver neither stores nor moves charge through it.'
    : hasSample
      ? kind.watch
      : `${kind.watch} Run a model first for live numbers.`;
  return {
    kindLabel: kindLabelFor(part, inspection),
    what,
    role,
    watch,
    tryThis,
  };
}

export const glossary: [string, string][] = [
  ['Node', 'An electrical point in the solver. A physical part is mapped to one node; several parts can share a node.'],
  ['Contact / element', 'A connection between two nodes. A resistor conducts; a switch conducts only while closed.'],
  ['Open contact', 'A deliberately broken connection. It can still hold voltage while carrying no current.'],
  ['Resistance (Ω)', 'How strongly a contact opposes current. Bigger number = weaker connection. 1 GΩ is a very weak path.'],
  ['Capacitance (F)', 'How much charge a part stores per volt. 1 pF = 10⁻¹² F. Small parts store very little.'],
  ['τ = R·C', 'The time constant: how quickly stored charge bleeds away. After τ, about 63% has gone; after 5τ, about 95%.'],
  ['ΔV', 'Voltage difference across one contact. Zero current through a contact does not imply zero ΔV.'],
  ['Residual', 'The voltage left at first touch — the number the demo tries to keep under the tolerance.'],
  ['Assumed', 'Supplied by the person who built the model, not measured. Every contact resistance here is assumed.'],
];
