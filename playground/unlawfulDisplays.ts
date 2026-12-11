// Unlawful displays as data (#117 item 5): each preset is a change to the
// display the playground has drawn, so it lands on any hull and any rule.
// The per-light checkboxes stay the hand seam; these are the named cases a
// watchkeeper should learn to catch. Pure (no window, no React) so a test
// can pin it.

import type { PlacedLight } from '../src/index.js';

export interface UnlawfulDisplay {
  id: string;
  label: string;
  /** What the viewer is shown that the rules forbid, and how it misleads. */
  note: string;
  /** Lights left out, by lightId. */
  missing?: readonly string[];
  /** Only these lights kept, by lightId; every other is left out. */
  only?: readonly string[];
  /** A colour shown in place of the right one, by lightId. */
  recolor?: Readonly<Record<string, string>>;
}

const STARBOARD = 'light:sidelight_starboard';
const PORT = 'light:sidelight_port';

export const UNLAWFUL_DISPLAYS: readonly UnlawfulDisplay[] = [
  {
    id: 'reversed-sidelights',
    label: 'Sidelights reversed',
    note: 'Red to starboard, green to port: her heading reads mirrored.',
    recolor: { [STARBOARD]: 'red', [PORT]: 'green' },
  },
  {
    id: 'port-sidelight-out',
    label: 'Port sidelight out',
    note: 'Green alone: from her port side she shows no colour at all.',
    missing: [PORT],
  },
  {
    id: 'starboard-sidelight-out',
    label: 'Starboard sidelight out',
    note: 'Red alone: from her starboard side she shows no colour at all.',
    missing: [STARBOARD],
  },
  {
    id: 'masthead-out',
    label: 'Masthead light out',
    note: 'Sidelights and sternlight only: a power vessel passing for one under sail.',
    missing: ['light:masthead'],
  },
  {
    id: 'sternlight-out',
    label: 'Sternlight out',
    note: 'Dark from astern: a vessel coming up to overtake sees nothing.',
    missing: ['light:sternlight'],
  },
  {
    id: 'masthead-only',
    label: 'Masthead light alone',
    note: 'One white light from ahead to 22.5° abaft either beam, none from astern: no aspect to read.',
    only: ['light:masthead'],
  },
];

export const unlawfulDisplayIds = UNLAWFUL_DISPLAYS.map((d) => d.id);

export function unlawfulDisplay(id: string): UnlawfulDisplay | undefined {
  return UNLAWFUL_DISPLAYS.find((d) => d.id === id);
}

/** The display with the preset's faults put in. */
export function applyUnlawful(placed: PlacedLight[], preset: UnlawfulDisplay): PlacedLight[] {
  return placed
    .filter(
      (l) =>
        !preset.missing?.includes(l.lightId) && (!preset.only || preset.only.includes(l.lightId)),
    )
    .map((l) => {
      const color = preset.recolor?.[l.lightId];
      return color === undefined || color === l.color ? l : { ...l, color };
    });
}

/** True when the preset changes this display: some light it names is there. */
export function changesDisplay(placed: PlacedLight[], preset: UnlawfulDisplay): boolean {
  const after = applyUnlawful(placed, preset);
  return after.length !== placed.length || after.some((l, i) => l !== placed[i]);
}
