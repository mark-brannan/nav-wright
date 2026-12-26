// Annex I heights and separations, read from colregs geometry.json and laid
// over the hand-anchored placement. z moves for every light; fx and py move
// only for the lights section 4 stands off from others across the deck (the
// 26(c)(ii) gear light, the 27(d) pairs). Where geometry.json is silent for the
// vessel (a rule's `when` does not match, or no length is known) the hand
// anchor stands and the light carries no `basis`. With a length, every light
// carries `heightM`.
//
// Units. A light's z is a fraction of the half-length scaled by
// LIGHT_Z_TO_X, so one z unit is (length / 2) * LIGHT_Z_TO_X metres: the
// same scale lightPosition() uses for the 3D scene. "Above the hull" and
// "above the gunwale" are measured from the hull's deck line vertically
// beneath the light (Annex I 1(a)); a separation between two lights ("4.5 m
// higher", "2 m apart", "above the sidelights") is the plain vertical
// distance between them.

import type { FactRecord } from 'colregs-engine';
import type { GeometryData } from 'colregs-engine/schema';
import { deckZAt, type HullSpec } from './hulls.js';
import { LIGHT_Z_TO_X } from './modelTransform.js';
import type { PlacedLight } from './placement.js';

type Entry = GeometryData['vertical_positioning'][number];

export function holds(when: Entry['when'], facts: FactRecord): boolean {
  if (!when) return true;
  return Object.entries(when).every(([fact, want]) => {
    const have = facts[fact as keyof FactRecord] as unknown;
    if (have === undefined) return false;
    if (typeof want === 'string') return have === want;
    if (typeof want === 'boolean') return have === want;
    if (Array.isArray(want)) return want.includes(have as string);
    if (typeof have !== 'number') return false;
    const w = want;
    return (
      (w.gte === undefined || have >= w.gte) &&
      (w.gt === undefined || have > w.gt) &&
      (w.lte === undefined || have <= w.lte) &&
      (w.lt === undefined || have < w.lt)
    );
  });
}

const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);

const addBasis = (l: PlacedLight, ...cites: string[]) => {
  l.basis = [...new Set([...(l.basis ?? []), ...cites])];
};

/** Metres per z unit for a vessel of this length. */
export function metresPerZ(lengthM: number): number {
  return (lengthM / 2) * LIGHT_Z_TO_X;
}

/** The Annex I 4 entry geometry.json keys to a rule entry: 4(a) for the
 * 26(c)(ii) gear, 4(b) for the 27(d) sides. */
export function directionRule(
  geometry: GeometryData | undefined,
  entry: string,
): NonNullable<GeometryData['direction_indicating']>[number] | undefined {
  return geometry?.direction_indicating?.find((e) => e.applies_to_entries?.includes(entry));
}

/** The hand position of the gear light: this far astern of the mast. */
const GEAR_HAND_FX = 0.18;
/** The least gap, in fx, at which a drawn light clears the mast's line in
 * the profile (a 5 px lamp and half a 2 px mast, at 185 px per fx). */
const MAST_CLEARANCE_FX = 0.035;

/**
 * Where the 26(c)(ii) light or shape stands: astern of the mast on the
 * centreline, the way the fishing hull's gear is drawn. With 4(a) and a
 * length, at the nearest distance inside its limits that clears the mast.
 */
export function gearStation(
  hull: HullSpec,
  lengthM?: number,
  geometry?: GeometryData,
): { fx: number; py: number } {
  const limits = directionRule(geometry, 'rule:26c_ii')?.horizontal_from_identity_lights_m;
  let off = GEAR_HAND_FX;
  if (limits && lengthM !== undefined) {
    const half = lengthM / 2;
    off = clamp(MAST_CLEARANCE_FX, (limits.min ?? 0) / half, (limits.max ?? Infinity) / half);
  }
  return { fx: hull.mastX - off, py: 0 };
}

/**
 * Where a 27(d) light or shape stands, `side` -1 for port and 1 for
 * starboard: at the end of a yard half as long again as the half-beam, and
 * with 4(b) and a length never nearer than its minimum.
 */
export function sideStation(
  hull: HullSpec,
  side: number,
  lengthM?: number,
  geometry?: GeometryData,
): { fx: number; py: number } {
  const min = directionRule(geometry, 'rule:27d')?.horizontal_from_ram_lights_m?.min;
  const floor = min !== undefined && lengthM !== undefined ? min / (lengthM / 2) : 0;
  return { fx: hull.mastX - 0.12, py: side * Math.max(hull.beam * 1.5, floor) };
}

export function applyAnnexI(
  lights: PlacedLight[],
  hull: HullSpec,
  facts: FactRecord,
  geometry: GeometryData,
): PlacedLight[] {
  const length = facts['fact:length_m'];
  if (typeof length !== 'number' || !(length > 0)) return lights;

  const out = lights.map((l) => ({ ...l }));
  const k = metresPerZ(length);
  // Metres are counted from the deck under the foremast, where the masthead
  // and the column stand, so a height there is a height above the hull and a
  // difference anywhere is a vertical distance. A light elsewhere converts
  // with `rise`: how far the deck under it sits above the deck at the mast.
  const deckZ = deckZAt(hull, hull.mastX);
  const toM = (z: number) => (z - deckZ) * k;
  const toZ = (m: number) => deckZ + m / k;
  const rise = (fx: number) => (deckZAt(hull, fx) - deckZ) * k;

  const rules = geometry.vertical_positioning.filter((e) => holds(e.when, facts));
  const rule = (cite: string) => rules.find((e) => e.cite === cite);
  const power = facts['fact:propulsion'] === 'propulsion:power';

  const byZDesc = (a: PlacedLight, b: PlacedLight) => b.z - a.z;
  const fwdMast = out
    .filter((l) => l.lightId === 'light:masthead' && l.fx === hull.mastX)
    .sort(byZDesc);
  const aftMast = out.filter(
    (l) => l.lightId === 'light:masthead' && l.fx === hull.aftMastX && l.fx !== hull.mastX,
  );
  // groups geometry.json keys by applicability entry
  const allRound = (l: PlacedLight) => l.lightId === 'light:all_round';
  const ofEntries = (entries: string[] | undefined) =>
    entries ? out.filter((l) => allRound(l) && entries.includes(l.sourceEntry)) : [];
  const anchorRule = rules.find((e) => e.cite === 'AnxI.2(k)');
  const fishingRule = rules.find((e) => e.cite === 'AnxI.2(j)');
  const gearRule = geometry.direction_indicating?.find((e) => e.cite === 'AnxI.4(a)');
  const obstructionRule = geometry.direction_indicating?.find((e) => e.cite === 'AnxI.4(b)');
  const anchors = ofEntries(anchorRule?.applies_to_entries).sort((a, b) => b.fx - a.fx);
  const gearLights = ofEntries(gearRule?.applies_to_entries);
  const sideOf = ofEntries(obstructionRule?.applies_to_entries);
  // 27(f): the foremast-head light and the two fore-yard lights placement.ts keys
  const mineHeads = out.filter((l) => allRound(l) && l.key.endsWith(':head'));
  for (const l of gearLights) Object.assign(l, gearStation(hull, length, geometry));
  for (const l of sideOf) Object.assign(l, sideStation(hull, Math.sign(l.py), length, geometry));
  const own = new Set([...anchors, ...gearLights, ...sideOf, ...mineHeads]);
  const column = out
    .filter(
      (l) =>
        allRound(l) &&
        l.fx === hull.mastX &&
        l.py === 0 &&
        !own.has(l) &&
        !l.key.includes(':yard-'),
    )
    .sort(byZDesc);
  const sidelights = out.filter((l) => l.lightId.startsWith('light:sidelight') && !l.combined);
  const combinedSides = out.filter((l) => l.lightId.startsWith('light:sidelight') && l.combined);
  const towingLit = out.some((l) => l.lightId === 'light:towing');
  // where the sidelights are fitted, lit or not (26(c)(iii) lights them only
  // when making way): the floor 2(j) and 4(a) measure from
  const sideFitZ = () =>
    sidelights.length ? Math.max(...sidelights.map((l) => l.z)) : hull.sideLightZ;
  // 4(b): the 27(d) pairs' lowest light is held above the hull under the pairs
  const sideOfRise = sideOf.length ? rise(sideOf[0].fx) : 0;

  // vertical line spacing (2(i)): applies by length, to every vessel
  const spacingRule = rule('AnxI.2(i)(i)') ?? rule('AnxI.2(i)(ii)');
  const s = spacingRule?.min_spacing_m;
  const lowestMin = spacingRule?.lowest_light?.min_m;

  // forward masthead height (2(a)(i), 2(c), 2(d)), power-driven vessels
  const mastRule = power
    ? (rule('AnxI.2(a)(i)') ?? rule('AnxI.2(c)') ?? rule('AnxI.2(d)'))
    : undefined;
  let mastTopM: number | null = null;
  let mastCites: string[] = [];
  if (mastRule && fwdMast.length) {
    const breadth = hull.beam * length; // half-beam is in half-length units
    let lo = typeof mastRule.min_m === 'number' ? mastRule.min_m : 0;
    if (mastRule.cite === 'AnxI.2(a)(i)' && breadth > lo) lo = breadth; // "not less than such breadth"
    const hi = mastRule.max_m ?? Infinity;
    lo = Math.min(lo, hi);
    if (mastRule.min_above_sidelights_m !== undefined && sidelights.length) {
      const sideTop = Math.max(...sidelights.map((l) => toM(l.z)));
      lo = Math.max(lo, sideTop + mastRule.min_above_sidelights_m);
    }
    mastTopM = clamp(toM(fwdMast[0].z), lo, hi);
    mastCites = [mastRule.cite];
  }

  // the vertical column of all-rounds
  if (s !== undefined && column.length) {
    let topM = toM(column[0].z);
    if (mastTopM !== null) {
      const mastLow = mastTopM - (fwdMast.length - 1) * s;
      topM = Math.min(topM, mastLow - s);
    }
    // 2(i) governs lights "in a vertical line": two or three. A lone
    // all-round (23(d)(i), 30(b)) only has to stay clear below the masthead.
    const line = column.length >= 2;
    const lowestOk = !line || towingLit || lowestMin === undefined ? -Infinity : lowestMin;
    const below = (column.length - 1) * s;
    topM = Math.max(topM, lowestOk + below);
    // 4(b): the 27(d) pairs sit no higher than the lowest of the column, and
    // the pairs are themselves a 2(i) vertical line, so the column clears them
    const sideOfFloor = sideOf.length
      ? sideOfRise + sideOfTopFloor(sideOf, s, towingLit, lowestMin)
      : null;
    const raisedForSides = sideOfFloor !== null && sideOfFloor + below > topM;
    if (raisedForSides) topM = sideOfFloor + below;
    // 2(j): the fishing pair's lower light at least twice the pair's spacing
    // above the sidelights (hand anchors: the 2(g) cap only lowers them)
    const fishing = fishingRule?.applies_to_entries?.includes(column[0].sourceEntry);
    const fishingFloor =
      fishing && fishingRule?.min_multiple_of_pair_spacing !== undefined
        ? toM(sideFitZ()) + fishingRule.min_multiple_of_pair_spacing * s
        : null;
    if (fishingFloor !== null) topM = Math.max(topM, fishingFloor + below);
    const moved = topM !== toM(column[0].z);
    column.forEach((l, i) => {
      l.z = toZ(topM - i * s);
      if (line) addBasis(l, spacingRule!.cite);
      else if (moved) addBasis(l, 'AnxI.2(f)(i)');
      if (raisedForSides) addBasis(l, obstructionRule!.cite);
      if (fishingFloor !== null) addBasis(l, fishingRule!.cite);
    });
    if (mastTopM !== null) {
      // 2(f)(i): masthead lights above and clear of every other light
      const mastLow = mastTopM - (fwdMast.length - 1) * s;
      if (mastLow < topM + s) {
        mastTopM += topM + s - mastLow;
        mastCites.push('AnxI.2(f)(i)');
      }
    }
  }

  // 27(f): the foremast-head light clears below the masthead light (2(f)(i))
  // yet stands on the deck; where the masthead is too low for both, it goes up
  if (mastTopM !== null && s !== undefined && mineHeads.length) {
    const need = Math.max(...mineHeads.map((h) => rise(h.fx))) + fwdMast.length * s;
    if (mastTopM < need) {
      mastTopM = need;
      mastCites.push('AnxI.2(f)(i)');
    }
  }

  if (mastTopM !== null) {
    const step = s ?? 0;
    fwdMast.forEach((l, i) => {
      l.z = toZ(mastTopM! - i * step);
      addBasis(
        l,
        ...mastCites,
        ...(s !== undefined && fwdMast.length > 1 ? [spacingRule!.cite] : []),
      );
    });
  }

  // after masthead light 4.5 m above the forward one (2(a)(ii))
  const afterRule = rule('AnxI.2(a)(ii)');
  if (afterRule && typeof afterRule.min_m === 'number') {
    const ref = mastTopM ?? (mastRule ? toM(hull.mastTopZ) : null);
    for (const l of aftMast) {
      const m = Math.max(toM(l.z), (ref ?? toM(hull.mastTopZ)) + afterRule.min_m);
      l.z = toZ(m);
      addBasis(l, afterRule.cite);
    }
  }

  // sidelights no higher above the hull than three quarters of the forward
  // masthead's height above the hull (2(g)), each over its own deck
  const sideRule = rule('AnxI.2(g)');
  if (sideRule?.max_fraction_of_masthead_height !== undefined && mastTopM !== null) {
    const cap = sideRule.max_fraction_of_masthead_height * mastTopM;
    for (const l of sidelights) {
      l.z = Math.min(l.z, toZ(rise(l.fx) + cap));
      addBasis(l, sideRule.cite);
    }
  }
  // a combined lantern sits at least 1 m below the masthead light (2(h))
  const lanternRule = rule('AnxI.2(h)');
  if (lanternRule?.min_below_m !== undefined && mastTopM !== null) {
    for (const l of combinedSides) {
      l.z = Math.min(l.z, toZ(mastTopM - lanternRule.min_below_m));
      addBasis(l, lanternRule.cite);
    }
  }

  // towing lights in a vertical line above the sternlight (24(a)(iv), 2(i)),
  // or, with no sternlight (US Inland 24(c)), from where the lowest stands;
  // 2(i)'s lowest-light minimum is excepted where a towing light is required
  const stern = out.find((l) => l.lightId === 'light:sternlight' && !l.combined);
  const tows = out.filter((t) => t.lightId === 'light:towing').sort((a, b) => a.z - b.z);
  if (s !== undefined && (stern || tows.length > 1)) {
    const baseM = stern ? toM(stern.z) : toM(tows[0].z) - s;
    for (const [i, l] of tows.entries()) {
      l.z = toZ(baseM + (i + 1) * s);
      addBasis(l, spacingRule!.cite);
      if (stern) addBasis(stern, spacingRule!.cite);
    }
  }

  // 2(k): the forward anchor light at least 4.5 m above the after one, and
  // on a vessel of 50 m or more at least 6 m above the hull
  if (anchorRule && anchors.length >= 2) {
    const fore = anchors[0];
    const aft = anchors[anchors.length - 1];
    let lo = typeof anchorRule.min_m === 'number' ? toM(aft.z) + anchorRule.min_m : -Infinity;
    const also = anchorRule.also;
    if (typeof also === 'object' && typeof also.min_m === 'number' && holds(also.when, facts))
      lo = Math.max(lo, rise(fore.fx) + also.min_m);
    fore.z = toZ(Math.max(toM(fore.z), lo));
    addBasis(fore, anchorRule.cite);
    addBasis(aft, anchorRule.cite);
  }

  // 4(b): the 27(d) pairs, each a 2(i) line, the upper no higher than the
  // lowest light of the 27(b)(i) column
  if (sideOf.length && obstructionRule) {
    const floor =
      s === undefined ? -Infinity : sideOfRise + sideOfTopFloor(sideOf, s, towingLit, lowestMin);
    const ceiling = column.length ? toM(column[column.length - 1].z) : Infinity;
    const topM = clamp(Math.max(...sideOf.map((l) => toM(l.z))), floor, ceiling);
    for (const pair of byColour(sideOf)) {
      pair.forEach((l, i) => {
        l.z = toZ(topM - i * (s ?? 0));
        addBasis(l, obstructionRule.cite);
        if (s !== undefined && pair.length > 1) addBasis(l, spacingRule!.cite);
      });
    }
  }

  // 4(a): the gear light no higher than the 26(c)(i) white (the column's
  // lower light) and no lower than the sidelights
  if (gearRule && gearLights.length) {
    const lo = sideFitZ();
    const hi = column.length ? column[column.length - 1].z : Infinity;
    for (const l of gearLights) {
      l.z = clamp(l.z, lo, Math.max(lo, hi));
      addBasis(l, gearRule.cite);
    }
  }

  // 27(f): the foremast-head light stays below and clear of the forward
  // masthead light (2(f)(i)) and on or above the deck (the masthead was lifted
  // for room above); the fore-yard lights keep their drop below it, pulled
  // down to the sidelights' height or the deck, whichever is higher, and
  // never left below the deck
  const mastLowZ = Math.min(...fwdMast.map((l) => l.z));
  if (fwdMast.length && s !== undefined) {
    for (const head of mineHeads) {
      const ceiling = mastLowZ - s / k;
      const dz = clamp(head.z, deckZAt(hull, head.fx), ceiling) - head.z;
      const yards = out.filter(
        (y) => y.sourceEntry === head.sourceEntry && y.key.includes(':yard-'),
      );
      if (dz !== 0) {
        head.z += dz;
        if (dz < 0) addBasis(head, 'AnxI.2(f)(i)');
        for (const y of yards) {
          const floor = Math.max(sideFitZ(), deckZAt(hull, y.fx));
          y.z = dz > 0 ? y.z + dz : Math.min(y.z, Math.max(y.z + dz, floor));
          if (dz < 0) addBasis(y, 'AnxI.2(f)(i)');
        }
      }
      for (const y of yards) y.z = Math.max(y.z, deckZAt(hull, y.fx));
    }
  }

  // every light carries its height above the hull, over the deck beneath it
  for (const l of out) {
    const m = toM(l.z) - rise(l.fx);
    l.heightM = Math.abs(m) < 1e-9 ? 0 : m;
  }
  return out;
}

/** Lights grouped by colour, each group top-down. */
function byColour(lights: PlacedLight[]): PlacedLight[][] {
  const groups = new Map<string, PlacedLight[]>();
  for (const l of lights) groups.set(l.color, [...(groups.get(l.color) ?? []), l]);
  return [...groups.values()].map((g) => g.sort((a, b) => b.z - a.z));
}

/** The lowest height, in metres, the top of the 27(d) pairs may take: each
 * pair is a 2(i) vertical line, its lowest light held to 2(i)'s minimum. */
function sideOfTopFloor(
  sideOf: PlacedLight[],
  s: number,
  towingLit: boolean,
  lowestMin: number | undefined,
): number {
  const n = Math.max(...byColour(sideOf).map((g) => g.length));
  const lowest = n < 2 || towingLit || lowestMin === undefined ? -Infinity : lowestMin;
  return lowest + (n - 1) * s;
}
