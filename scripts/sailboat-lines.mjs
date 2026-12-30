// Turns a hand-traced vessel drawing (docs/research/sailboat-lines/<id>.json)
// into SVGs of its profile, plan, body plan and a lofted 3D view, so a traced
// hull can be judged by eye before it goes anywhere near src/hulls.tsx, and
// into models/<id>.glb, the same loft as a mesh the 3D views can show
// (MODELS.md).
//
//   node scripts/sailboat-lines.mjs [id ...]     (default: every json there)
//
// Units are feet, x forward from the transom, z up from the waterline, y to
// starboard. The loft has no lines plan to work from: sections are a rounded
// canoe body down to an assumed depth, with the keel below it as a thin fin
// following the traced profile. Deterministic: same trace, same files.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { glb } from './glb.mjs';

const MODELS = join(dirname(fileURLToPath(import.meta.url)), '..', 'models');
const DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'docs',
  'research',
  'sailboat-lines',
);

/**
 * Loft defaults, for a yacht; a trace's `loft` overrides any of them. canoeDepth
 * is the canoe body's depth below the waterline at its deepest, as a fraction
 * of draft; keelTop and keelBottom the keel's half-thickness in ft at the
 * garboard and at the bottom; bilge the section roundness (2 is elliptical,
 * higher is boxier); fullness the exponent on the canoe body's depth along the
 * waterline (1 is a sine, lower holds full depth further toward the ends).
 * crowdEnds packs the stations toward the ends, for a stern that rounds in
 * within a few feet; paintLine gives every section a vertex on the boot-top,
 * for a hull that floats down by the stern; crowdKeel, above 1, packs the
 * vertices below it toward the keel, for a flat floor; breaks are x where the outline
 * steps, as at a sternpost under a counter, and get a station on each side;
 * profileSteps is how many steps the profile drawing takes along the sheer and
 * the paint line, for a long hull with a raked stem;
 * spar is the half-width in ft of a mast or a beam, which otherwise grows with
 * the length.
 */
const LOFT = { canoeDepth: 0.4, keelTop: 0.55, keelBottom: 0.3, bilge: 2.4, fullness: 0.7 };
const STATIONS = 48;
/** Rig entries drawn as spars or posts; the rest are wire. Masts are the keys ending in "mast". */
const SPAR = /(mast|boom|bowsprit|boomkin|gaff|yard|bitt|beam|staff)$/i;
const MAST = /mast$/i;
const SECTION = 28;
/** With paintLine, the samples of a section above the boot-top. */
const ABOVE = 10;

const f = (n) => (Math.round(n * 100) / 100).toString();

function interp(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}

/** z values where a vertical line at x crosses a closed polygon. */
function slice(poly, x) {
  const zs = [];
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % poly.length];
    if ((x0 <= x && x < x1) || (x1 <= x && x < x0))
      zs.push(z0 + ((z1 - z0) * (x - x0)) / (x1 - x0));
  }
  return zs;
}

function model(trace) {
  const { profile, plan } = trace;
  // LOA spans the hull's ends unless the trace names them: an outboard rudder
  // or a boomkin drawn into the outline would otherwise stretch the scale.
  const [transomX, stemX] = profile.loaFromX ?? [
    Math.min(...profile.hull.map((p) => p[0])),
    Math.max(...profile.hull.map((p) => p[0])),
  ];
  const ftPerPx = trace.specs.loaFt / (stemX - transomX);
  const wl = profile.waterlineY;
  const P = ([x, y]) => [(x - transomX) * ftPerPx, (wl - y) * ftPerPx];
  const hull = profile.hull.map(P);
  const loa = trace.specs.loaFt;
  const half = plan.halfBreadth.map(([x, h]) => [(x - transomX) * ftPerPx, h * ftPerPx]);

  // The hull's own ends, inside the length overall where a deck overhangs them.
  const hullXs = hull.map((p) => p[0]);
  const hullAft = Math.max(0, Math.min(...hullXs));
  const hullFwd = Math.min(loa, Math.max(...hullXs));

  const top = (x) => Math.max(...slice(hull, x));
  const bottom = (x) => Math.min(...slice(hull, x));
  const beam = (x) => interp(half, x);
  // The waterline's ends are where the bottom crosses z = 0.
  const xs = Array.from({ length: 400 }, (_, i) => (loa * (i + 0.5)) / 400);
  const wet = xs.filter((x) => bottom(x) < 0);
  const [wlAft, wlFwd] = [wet[0], wet[wet.length - 1]];
  const draft = -Math.min(...xs.map(bottom));
  const L = { ...LOFT, ...trace.loft };
  const canoe = (x) => {
    const t = (x - wlAft) / (wlFwd - wlAft);
    const dip = t <= 0 || t >= 1 ? 0 : L.canoeDepth * draft * Math.sin(Math.PI * t) ** L.fullness;
    return Math.max(bottom(x), -dip);
  };

  // Traced stations, when the trace has a body plan to work from: each is
  // normalised to its own sheer half-breadth and its own sheer-to-keel depth,
  // then stretched over this hull's profile and plan at the same fraction of
  // its length. The keel and canoe-body defaults are then not used.
  // `sections.absolute` keeps their half-breadths in feet instead: for a stern
  // that is widest below its deck, where the sheer is no measure of the rest.
  const absolute = trace.sections?.absolute;
  const stations = (trace.sections?.stations ?? [])
    .map(({ t, pts }) => {
      const zs = pts.map((p) => p[1]);
      const [lo, hi] = [Math.min(...zs), Math.max(...zs)];
      const sheer = absolute ? 1 : pts.find((p) => p[1] === hi)[0];
      const shape = pts
        .map(([h, z]) => [(z - lo) / (hi - lo), h / sheer])
        .sort((a, b) => a[0] - b[0]);
      return { x: t * loa, shape };
    })
    .sort((a, b) => a.x - b.x);
  const traced = (x, z) => {
    const zt = top(x);
    const zb = bottom(x);
    if (z > zt || z < zb) return 0;
    const zeta = (z - zb) / Math.max(zt - zb, 1e-6);
    const n = stations.length - 1;
    const after = stations.findIndex((s) => s.x > x);
    const [i, j] = after < 0 ? [n, n] : after === 0 ? [0, 0] : [after - 1, after];
    const k = i === j ? 0 : (x - stations[i].x) / (stations[j].x - stations[i].x);
    const eta = (1 - k) * interp(stations[i].shape, zeta) + k * interp(stations[j].shape, zeta);
    return absolute ? eta : beam(x) * eta;
  };

  /** Half-breadth of the section at station x, height z. */
  const y = (x, z) => {
    if (stations.length) return traced(x, z);
    const zt = top(x);
    const zc = canoe(x);
    const zb = bottom(x);
    if (z > zt || z < zb) return 0;
    const keel =
      zc - zb < 0.05
        ? 0
        : L.keelBottom + (L.keelTop - L.keelBottom) * Math.min(1, (z - zb) / (zc - zb));
    if (z < zc) return Math.min(keel, beam(x));
    const u = Math.min(1, (zt - z) / Math.max(zt - zc, 1e-6));
    return Math.max(keel, beam(x) * (1 - u ** L.bilge) ** (1 / L.bilge));
  };

  /** Section outline from sheer to keel bottom, starboard half. */
  const section = (x) => {
    const zt = top(x);
    const zb = bottom(x);
    const zp = Math.min(zt, Math.max(zb, interp(boottop, x)));
    return Array.from({ length: SECTION + 1 }, (_, j) => {
      if (L.paintLine) {
        const k = (j - ABOVE) / (SECTION - ABOVE);
        const down = L.crowdKeel ? 1 - (1 - k) ** L.crowdKeel : k;
        const z = j <= ABOVE ? zt - ((zt - zp) * j) / ABOVE : zp - (zp - zb) * down;
        return [y(x, z), z];
      }
      // Traced stations crowd the samples toward the keel, where a ship's flat
      // floor turns into its bilge within a few percent of the depth.
      const z = stations.length
        ? zt - (zt - zb) * (1 - (1 - j / SECTION) ** 1.6)
        : zt - ((zt - zb) * j) / SECTION;
      return [y(x, z), z];
    });
  };

  const rig = Object.fromEntries(Object.entries(profile.rig).map(([k, v]) => [k, v.map(P)]));
  const boottop = profile.boottopTopY.map(P);
  // A yacht's coachroof, or a ship's several deckhouses: each a polyline from
  // the aft foot over the top to the forward foot. The feet give its ends,
  // the points between them its top.
  const houses = (profile.houses ?? [profile.coachroof]).map((h) => h.map(P));
  const houseX = houses.map((h) => [h[0][0], h[h.length - 1][0]]);
  const houseTop = houses.map((h) => h.slice(1, -1).sort((a, b) => a[0] - b[0]));
  // Each house's width as a fraction of the deck's: a poop or a topgallant
  // forecastle runs the full beam, a coachroof or a deckhouse less. Or, where
  // the drawing has the house's own plan, its half-breadths, aft to forward.
  const houseBreadth = houses.map((_, i) => profile.houseBreadth?.[i] ?? 0.62);
  const housePlan = houseBreadth.map((b) =>
    Array.isArray(b) ? b.map(([x, h]) => [(x - transomX) * ftPerPx, h * ftPerPx]) : null,
  );
  const houseHalf = (i, x) => (housePlan[i] ? interp(housePlan[i], x) : houseBreadth[i] * beam(x));
  // Where a house is cut: evenly, and at each turn of its own plan and top.
  const houseXs = (i, n) => {
    const [x0, x1] = houseX[i];
    const even = Array.from({ length: n + 1 }, (_, k) => x0 + ((x1 - x0) * k) / n);
    if (!housePlan[i]) return even;
    const turns = [...housePlan[i], ...houseTop[i]].map((p) => p[0]);
    return [...new Set([...even, ...turns.filter((x) => x > x0 && x < x1)])].sort((a, b) => a - b);
  };
  // A tug's bulwark stands on the deck edge: its cap rail, aft to forward.
  const bulwark = (profile.bulwark ?? []).map(P);
  // Funnels are round: a raked axis from foot to top, and a diameter.
  const funnels = (profile.funnels ?? []).map(({ axis, dia }) => ({
    axis: axis.map(P),
    r: (dia * ftPerPx) / 2,
  }));
  // Even spacing, or crowded toward the ends (`loft.crowdEnds`) where a round
  // stern closes within a few feet.
  const hullLength = hullFwd - hullAft;
  const stationXs = Array.from({ length: STATIONS + 1 }, (_, i) => {
    const x = L.crowdEnds
      ? (hullLength * (1 - Math.cos((Math.PI * i) / STATIONS))) / 2
      : (hullLength * i) / STATIONS;
    return hullAft + Math.min(Math.max(x, 0.02), hullLength - 0.02);
  });
  for (const [x] of (L.breaks ?? []).map((b) => P([b, 0]))) stationXs.push(x - 0.01, x + 0.01);
  stationXs.sort((a, b) => a - b);
  // Rudders hung on the end posts, each a plate: its outline. A double-ended
  // ferry has one at the bow too.
  const rudders = [profile.rudder, profile.bowRudder].filter(Boolean).map((r) => r.map(P));
  const ft = (px) => px * ftPerPx;
  // Decks and houses that are wider than the hull, or have a plan of their own.
  const tiers = (profile.tiers ?? []).map((t) => ({
    ...t,
    bottom: t.bottom.map(P),
    top: t.top.map(P),
    half: t.halfBreadth.map(([x, h]) => [P([x, 0])[0], ft(h)]),
    inner: t.innerHalfBreadth?.map(([x, h]) => [P([x, 0])[0], ft(h)]),
    crown: ft(t.crown ?? 0),
  }));
  // Posts and booms, one each side: a bar `half` ft thick each way, or round,
  // with `r` its radius at foot and head. `out` may differ between the two.
  const posts = (profile.posts ?? []).map(({ foot, head, out, r, half = 0.3, part = 'house' }) => {
    const [outFoot, outHead] = [out].flat().length === 2 ? out : [out, out];
    return {
      foot: P(foot),
      head: P(head),
      out: [ft(outFoot), ft(outHead)],
      r: r?.map(ft),
      half,
      part,
    };
  });
  // A deck set below the sheer, inside a bulwark that is part of the hull's
  // own side: its height at the side and on the centreline.
  const sunkDeck = profile.sunkDeck && {
    side: profile.sunkDeck.side.map(P),
    centre: profile.sunkDeck.centre.map(P),
  };
  // Upright shapes traced from the side, each with its own thickness: a
  // casing, or a mast that is a box of plating.
  const fins = (profile.fins ?? []).map((n) => ({
    ...n,
    outline: n.outline.map(P),
    half: n.halfBreadth.map(([x, h]) => [P([x, 0])[0], ft(h)]),
  }));
  const paddles = profile.paddles && {
    ...profile.paddles,
    axis: P(profile.paddles.axis),
    rims: profile.paddles.rims.map(ft),
    floats: profile.paddles.floats.map(ft),
    out: profile.paddles.out.map(ft),
    under: P([0, profile.paddles.underY])[1],
  };
  // Line weights, labels and the camera grow with the boat past 60 ft, so a
  // ship reads at the same size as a yacht; smaller boats draw as before.
  const u = Math.max(1, loa / 60);
  return {
    trace,
    loa,
    hull,
    half,
    top,
    bottom,
    beam,
    canoe,
    y,
    section,
    rig,
    boottop,
    houses,
    houseX,
    houseTop,
    houseHalf,
    houseXs,
    bulwark,
    funnels,
    rudders,
    tiers,
    posts,
    sunkDeck,
    fins,
    paddles,
    beamMax: Math.max(...[half, ...tiers.map((t) => t.half)].flat().map((p) => p[1])),
    hullAft,
    hullFwd,
    stationXs,
    L,
    traced: stations.length,
    u,
    wlAft,
    wlFwd,
    draft,
    ftPerPx,
  };
}

// ---- drawing ---------------------------------------------------------------

const C = {
  ink: '#1d2733',
  topsides: '#14304f',
  bottom: '#9c3b2f',
  deck: '#d9cfb8',
  house: '#efe9dc',
  water: '#3d7ea6',
  rig: '#5a6470',
  grid: '#b9c3cc',
  bg: '#f7f5f0',
};

const pathOf = (pts, close = true) =>
  pts.map(([a, b], i) => `${i ? 'L' : 'M'}${f(a)},${f(b)}`).join(' ') + (close ? ' Z' : '');

function svg(w, h, body, title, u = 1) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(w)} ${f(h)}" width="${f((w * 24) / u)}" height="${f((h * 24) / u)}" font-family="system-ui, sans-serif">
<title>${title}</title>
<rect width="100%" height="100%" fill="${C.bg}"/>
${body}
</svg>
`;
}

const label = (x, y, text, size = 1.1) =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${f(size)}" fill="${C.ink}">${text}</text>`;

/** Side elevation, bow right; one SVG unit is one foot. */
function profileSvg(m) {
  const pad = 2 * m.u;
  const zMax = Math.max(
    ...Object.values(m.rig).flatMap((s) => s.map((p) => p[1])),
    ...m.posts.map(({ head }) => head[1]),
    ...m.fins.flatMap(({ outline }) => outline.map((p) => p[1])),
  );
  const spars = Object.values(m.rig)
    .flat()
    .map((p) => p[0]);
  const xMin = Math.min(0, ...spars);
  const xMax = Math.max(m.loa, ...spars) - xMin;
  const X = (x) => x - xMin + pad;
  const Y = (z) => zMax + pad - z;
  const T = (pts) => pts.map(([x, z]) => [X(x), Y(z)]);
  const w = xMax + 2 * pad;
  const h = zMax + m.draft + 2 * pad + m.u;
  // Topsides from the sheer down to the boot-top; bottom paint below it.
  const n = m.L.profileSteps ?? 80;
  const span = Array.from({ length: n + 1 }, (_, i) => (m.loa * i) / n).map((x) =>
    Math.min(Math.max(x, m.hullAft + 0.01), m.hullFwd - 0.01),
  );
  const boot = (x) => Math.min(m.top(x), Math.max(m.bottom(x), interp(m.boottop, x)));
  const topsides = [...span.map((x) => [x, m.top(x)]), ...span.reverse().map((x) => [x, boot(x)])];
  const rig = Object.entries(m.rig)
    .map(([k, [a, b]]) => {
      const sw = SPAR.test(k) ? (m.L.spar ? 2 * m.L.spar : 0.35 * m.u) : 0.08 * m.u;
      return `<line x1="${f(X(a[0]))}" y1="${f(Y(a[1]))}" x2="${f(X(b[0]))}" y2="${f(Y(b[1]))}" stroke="${C.rig}" stroke-width="${sw}" stroke-linecap="round"/>`;
    })
    .join('\n');
  const shape = (pts, fill, close = true) =>
    `<path d="${pathOf(T(pts), close)}" fill="${fill}" stroke="${C.ink}" stroke-width="${f(0.1 * m.u)}"/>`;
  const funnels = m.funnels
    .map(({ axis: [[x0, z0], [x1, z1]], r }) => [
      [x0 - r, z0],
      [x1 - r, z1],
      [x1 + r, z1],
      [x0 + r, z0],
    ])
    .map((pts) => shape(pts, C.rig) + '\n')
    .join('');
  const rudder = m.rudders.map((r) => shape(r, C.bottom) + '\n').join('');
  const paddles = paddleBars(m)
    .filter(([a]) => a[1] > 0)
    .map(
      ([a, b]) =>
        `<line x1="${f(X(a[0]))}" y1="${f(Y(a[2]))}" x2="${f(X(b[0]))}" y2="${f(Y(b[2]))}" stroke="${C.rig}" stroke-width="${f(0.12 * m.u)}"/>\n`,
    )
    .join('');
  const posts = m.posts
    .map(({ foot: [x0, z0], head: [x1, z1], r, half, part }) => {
      if (r) {
        const sides = [
          [x0 - r[0], z0],
          [x1 - r[1], z1],
          [x1 + r[1], z1],
          [x0 + r[0], z0],
        ];
        return shape(sides, C[part]) + '\n';
      }
      if (part === 'house')
        return (
          shape(
            [
              [x0, z0],
              [x1, z1],
            ],
            'none',
            false,
          ) + '\n'
        );
      const [a, b] = T([
        [x0, z0],
        [x1, z1],
      ]);
      return `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${C[part]}" stroke-width="${f(2 * half)}"/>\n`;
    })
    .join('');
  const fins = m.fins.map((n) => shape(n.outline, C[n.part]) + '\n').join('');
  const tiers = m.tiers
    .map((t) => shape([...t.bottom, ...[...tierRidge(t)].reverse()], C[t.part]) + '\n')
    .join('');
  // Outboard of the houses, so over them. `span` runs forward to aft here.
  const railAft = m.bulwark[0]?.[0];
  const bulwark = m.bulwark.length
    ? '\n' +
      shape(
        [...m.bulwark, ...[...span.filter((x) => x > railAft), railAft].map((x) => [x, m.top(x)])],
        C.topsides,
      )
    : '';
  const body = `
<rect x="0" y="${f(Y(0))}" width="${f(w)}" height="${f(h - Y(0))}" fill="${C.water}" opacity="0.12"/>
${rig}
${rudder}<path d="${pathOf(T(m.hull))}" fill="${C.bottom}" stroke="${C.ink}" stroke-width="${f(0.12 * m.u)}"/>
<path d="${pathOf(T(topsides))}" fill="${C.topsides}"/>
${paddles}${posts}${funnels}${fins}${tiers}${m.houses.map((hs) => shape(hs, C.house, false)).join('\n')}${bulwark}
<line x1="0" y1="${f(Y(0))}" x2="${f(w)}" y2="${f(Y(0))}" stroke="${C.water}" stroke-width="${f(0.1 * m.u)}"/>
${label(pad, h - 0.6 * m.u, `${m.trace.name} — profile, traced. LOA ${m.loa} ft, draft ${f(m.draft)} ft traced (${m.trace.specs.draftFt} spec)`, 1.1 * m.u)}`;
  return svg(w, h, body, `${m.trace.name} profile`, m.u);
}

/** Deck plan, bow right, with the waterline from the loft dashed inside it. */
function planSvg(m) {
  const pad = 2 * m.u;
  const spars = Object.values(m.rig)
    .flat()
    .map((p) => p[0]);
  const xMin = Math.min(0, ...spars);
  const bMax = m.beamMax;
  const w = Math.max(m.loa, ...spars) - xMin + 2 * pad;
  const h = 2 * bMax + 2 * pad + 2 * m.u;
  const X = (x) => x - xMin + pad;
  const Y = (y) => bMax + pad - y;
  const n = 120;
  const xs = m.L.crowdEnds ? m.stationXs : Array.from({ length: n + 1 }, (_, i) => (m.loa * i) / n);
  const deck = [
    ...xs.map((x) => [X(x), Y(m.beam(x))]),
    ...[...xs].reverse().map((x) => [X(x), Y(-m.beam(x))]),
  ];
  // From above, each tier hides what is under it; the hull is dashed on top.
  const tiers = m.tiers
    .filter((t) => !t.walls)
    .flatMap((t) => {
      const back = [...t.half].reverse();
      const sides = t.inner
        ? [1, -1].map((s) => [...t.half, ...[...t.inner].reverse()].map(([x, h]) => [x, s * h]))
        : [[...t.half, ...back.map(([x, h]) => [x, -h])]];
      return sides.map(
        (pts) =>
          `<path d="${pathOf(pts.map(([x, y]) => [X(x), Y(y)]))}" fill="${C[t.roof ?? 'deck']}" stroke="${C.ink}" stroke-width="${f(0.08 * m.u)}"/>\n`,
      );
    })
    .join('');
  const wlXs = xs.filter((x) => x > m.wlAft && x < m.wlFwd);
  const wlLine = [
    ...wlXs.map((x) => [X(x), Y(m.y(x, 0))]),
    ...[...wlXs].reverse().map((x) => [X(x), Y(-m.y(x, 0))]),
  ];
  const houses = m.houseX.map((_, i) => {
    const crXs = m.houseXs(i, 20);
    return [
      ...crXs.map((x) => [X(x), Y(m.houseHalf(i, x))]),
      ...[...crXs].reverse().map((x) => [X(x), Y(-m.houseHalf(i, x))]),
    ];
  });
  const centreSpars = ['bowsprit', 'boomkin']
    .filter((k) => m.rig[k])
    .map((k) => {
      const [a, b] = m.rig[k];
      return `<line x1="${f(X(a[0]))}" y1="${f(Y(0))}" x2="${f(X(b[0]))}" y2="${f(Y(0))}" stroke="${C.rig}" stroke-width="${f(0.4 * m.u)}" stroke-linecap="round"/>`;
    })
    .join('\n');
  const masts = Object.keys(m.rig)
    .filter((k) => MAST.test(k))
    .map((k) => m.rig[k][0][0]);
  const posts = m.posts
    .filter(({ r }) => r)
    .flatMap(({ foot, out, r, part }) =>
      [1, -1].map(
        (s) =>
          `<circle cx="${f(X(foot[0]))}" cy="${f(Y(s * out[0]))}" r="${f(r[0])}" fill="${C[part]}" stroke="${C.ink}" stroke-width="${f(0.08 * m.u)}"/>\n`,
      ),
    )
    .join('');
  const inferred =
    (m.trace.plan.inferredFromX -
      m.trace.profile.hull.reduce((a, p) => Math.min(a, p[0]), Infinity)) *
    m.ftPerPx;
  // Only where the trace says its plan stops being traced.
  const mark =
    m.trace.plan.inferredFromX === undefined
      ? ''
      : `<line x1="${f(X(inferred))}" y1="${f(Y(bMax))}" x2="${f(X(inferred))}" y2="${f(Y(-bMax))}" stroke="#c07a00" stroke-width="${f(0.06 * m.u)}" stroke-dasharray="${f(0.3 * m.u)} ${f(0.3 * m.u)}"/>
${label(X(inferred) + 0.3 * m.u, Y(bMax) + 0.4 * m.u, 'inferred →', 0.8 * m.u)}
`;
  const body = `
<line x1="0" y1="${f(Y(0))}" x2="${f(w)}" y2="${f(Y(0))}" stroke="${C.grid}" stroke-width="${f(0.08 * m.u)}" stroke-dasharray="${f(0.6 * m.u)} ${f(0.3 * m.u)}"/>
${centreSpars}
<path d="${pathOf(deck)}" fill="${C.deck}" stroke="${C.ink}" stroke-width="${f(0.14 * m.u)}"/>
${tiers}<path d="${pathOf(wlLine)}" fill="none" stroke="${C.water}" stroke-width="${f(0.1 * m.u)}" stroke-dasharray="${f(0.4 * m.u)} ${f(0.25 * m.u)}"/>
${houses.map((hs) => `<path d="${pathOf(hs)}" fill="${C.house}" stroke="${C.ink}" stroke-width="${f(0.08 * m.u)}"/>`).join('\n')}
${m.funnels.map(({ axis, r }) => `<circle cx="${f(X(axis[1][0]))}" cy="${f(Y(0))}" r="${f(r)}" fill="${C.rig}" stroke="${C.ink}" stroke-width="${f(0.08 * m.u)}"/>\n`).join('')}${masts.map((x) => `<circle cx="${f(X(x))}" cy="${f(Y(0))}" r="${f(0.35 * m.u)}" fill="${C.rig}"/>`).join('\n')}
${posts}${mark}${label(pad, h - 0.6 * m.u, `plan, traced. Beam ${f(2 * bMax)} ft traced (${m.trace.specs.beamFt} spec); dashed blue = loft waterline`, 1.1 * m.u)}`;
  return svg(w, h, body, `${m.trace.name} plan`, m.u);
}

/** Classic body plan: aft stations on the left half, forward on the right. */
function bodyPlanSvg(m) {
  // This view is only a beam wide, so it takes its weights from the beam.
  m = { ...m, u: Math.max(1, Math.max(...m.half.map((p) => p[1])) / 10) };
  const pad = 2 * m.u;
  const bMax = Math.max(...m.half.map((p) => p[1]));
  const zTop = Math.max(...Array.from({ length: 50 }, (_, i) => m.top((m.loa * (i + 0.5)) / 50)));
  const w = 2 * bMax + 2 * pad;
  const h = zTop + m.draft + 2 * pad + 2 * m.u;
  const X = (y) => bMax + pad + y;
  const Y = (z) => zTop + pad - z;
  const n = 10;
  const lines = [];
  for (let i = 1; i < n; i++) {
    const x = (m.loa * i) / n;
    const side = x < m.loa / 2 ? -1 : 1;
    const pts = m.section(x).map(([y, z]) => [X(side * y), Y(z)]);
    lines.push(
      `<path d="${pathOf(pts, false)}" fill="none" stroke="${side < 0 ? C.bottom : C.topsides}" stroke-width="${f(0.09 * m.u)}"/>`,
    );
  }
  const body = `
<line x1="${f(X(0))}" y1="0" x2="${f(X(0))}" y2="${f(h)}" stroke="${C.grid}" stroke-width="${f(0.06 * m.u)}"/>
<line x1="0" y1="${f(Y(0))}" x2="${f(w)}" y2="${f(Y(0))}" stroke="${C.water}" stroke-width="${f(0.08 * m.u)}"/>
${lines.join('\n')}
${label(pad, h - 0.6 * m.u, 'body plan, lofted: aft ← | → fwd, 10 stations', 0.9 * m.u)}`;
  return svg(w, h, body, `${m.trace.name} body plan`, m.u);
}

/** Flat-shaded perspective of the loft, painter-sorted. */
function loftSvg(m, { yaw = -0.62, pitch = 0.32 } = {}) {
  const rings = m.stationXs.map((x) => m.section(x).map(([y, z]) => [x, y, z]));
  const cx = m.loa / 2;
  const cam = ([x, y, z]) => {
    const X0 = x - cx;
    const xr = X0 * Math.cos(yaw) - y * Math.sin(yaw);
    const yr = X0 * Math.sin(yaw) + y * Math.cos(yaw);
    // Camera above the water, looking down by `pitch`: far points rise on screen.
    const zr = z * Math.cos(pitch) + yr * Math.sin(pitch);
    const depth = yr * Math.cos(pitch) - z * Math.sin(pitch);
    const s = (90 * m.u) / (90 * m.u + depth);
    return [xr * s, -zr * s, depth];
  };
  const light = (() => {
    const v = [-0.35, -0.55, 0.75];
    const l = Math.hypot(...v);
    return v.map((c) => c / l);
  })();
  const faces = [];
  const shade = (pts, base) => {
    const [a, b, c] = pts;
    const u = b.map((v, k) => v - a[k]);
    const v = c.map((w, k) => w - a[k]);
    let nrm = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...nrm) || 1;
    nrm = nrm.map((q) => q / l);
    const k = 0.45 + 0.55 * Math.abs(nrm[0] * light[0] + nrm[1] * light[1] + nrm[2] * light[2]);
    const hex = base.match(/\w\w/g).map((h) => Math.round(parseInt(h, 16) * k));
    return `rgb(${hex.join(',')})`;
  };
  const push = (pts, base, behind = 0) => {
    const p = pts.map(cam);
    const wet = pts.reduce((s, q) => s + q[2], 0) / pts.length < 0;
    const d = p.reduce((s, q) => s + q[2], 0) / p.length + behind;
    faces.push({ d, p, fill: shade(pts, base), wet });
  };
  for (const side of [1, -1]) {
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < SECTION; j++) {
        const q = [rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]].map(
          ([x, y, z]) => [x, side * y, z],
        );
        const zMid = q.reduce((s, p) => s + p[2], 0) / 4;
        push(q, zMid > 0.15 ? C.topsides : C.bottom);
      }
    }
  }
  for (const q of sunkDeckQuads(m)) push(q, C.deck);
  // Deck, a strip across the sheer.
  for (let i = 0; i < rings.length - 1 && !m.sunkDeck; i++) {
    const [a, b] = [rings[i][0], rings[i + 1][0]];
    push(
      [
        [a[0], a[1], a[2]],
        [b[0], b[1], b[2]],
        [b[0], -b[1], b[2]],
        [a[0], -a[1], a[2]],
      ],
      C.deck,
    );
  }
  for (const q of rudderQuads(m)) push(q, C.bottom);
  // Seen from above, so a deck's underside is left out: the painter's sort
  // would let it through.
  for (const t of m.tiers)
    for (const [q, part, under] of tierQuads(t)) if (!under) push(q, C[part]);
  // The wheels hang under the deck, so they sort a little behind its edge.
  for (const [a, b, w] of paddleBars(m)) for (const q of barQuads(a, b, w)) push(q, C.rig, 6);
  for (const [q, part] of postQuads(m)) push(q, C[part]);
  for (const n of m.fins) for (const q of finQuads(n)) push(q, C[n.part]);
  for (const q of bulwarkQuads(m)) push(q, C.topsides);
  for (const q of m.funnels.flatMap((fn) => funnelQuads(fn))) push(q, C.rig);
  // Each house as a lofted box.
  for (const h of m.houseX.keys()) {
    const hx = m.houseXs(h, 12);
    for (let i = 0; i < hx.length - 1; i++) {
      const [xa, xb] = [hx[i], hx[i + 1]];
      const za = m.top(xa);
      const zb = m.top(xb);
      const ta = interp(m.houseTop[h], xa);
      const tb = interp(m.houseTop[h], xb);
      const [wa, wb] = [m.houseHalf(h, xa), m.houseHalf(h, xb)];
      push(
        [
          [xa, wa, ta],
          [xb, wb, tb],
          [xb, -wb, tb],
          [xa, -wa, ta],
        ],
        C.house,
      );
      // A raised deck's sides are behind the bulwark, which the painter's sort
      // would let them through.
      if (m.bulwark.length && wa > 0.95 * m.beam(xa)) continue;
      for (const s of [1, -1])
        push(
          [
            [xa, s * wa, za],
            [xb, s * wb, zb],
            [xb, s * wb, tb],
            [xa, s * wa, ta],
          ],
          C.house,
        );
    }
  }
  faces.sort((a, b) => b.d - a.d);
  const all = faces.flatMap((q) => q.p);
  const rigLines = Object.entries(m.rig).map(([k, [a, b]]) => {
    const [p, q] = [cam([a[0], 0, a[1]]), cam([b[0], 0, b[1]])];
    all.push(p, q);
    return { p, q, w: SPAR.test(k) ? (m.L.spar ? 2 * m.L.spar : 0.3 * m.u) : 0.07 * m.u };
  });
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const pad = 2 * m.u;
  const [x0, y0] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  const w = Math.max(...xs) - x0 + pad;
  const h = Math.max(...ys) - y0 + pad + 1.5 * m.u;
  const P = ([x, y]) => `${f(x - x0)},${f(y - y0)}`;
  // Waterplane: a translucent sheet drawn over the underbody.
  const sea = [
    [-4 * m.u, -10 * m.u, 0],
    [m.loa + 10 * m.u, -10 * m.u, 0],
    [m.loa + 10 * m.u, 10 * m.u, 0],
    [-4 * m.u, 10 * m.u, 0],
  ].map(cam);
  // From above, the sea hides all that is under it and nothing above it.
  const back = faces.filter((q) => q.wet);
  const front = faces.filter((q) => !q.wet);
  const poly = (q) =>
    `<polygon points="${q.p.map(P).join(' ')}" fill="${q.fill}" stroke="${q.fill}" stroke-width="${f(0.03 * m.u)}"/>`;
  const body = `
${back.map(poly).join('\n')}
<polygon points="${sea.map(P).join(' ')}" fill="${C.water}" opacity="0.45"/>
${front.map(poly).join('\n')}
${rigLines.map(({ p, q, w: sw }) => `<line x1="${f(p[0] - x0)}" y1="${f(p[1] - y0)}" x2="${f(q[0] - x0)}" y2="${f(q[1] - y0)}" stroke="${C.rig}" stroke-width="${sw}" stroke-linecap="round"/>`).join('\n')}
${label(pad, h - 0.6 * m.u, m.traced ? `lofted from profile + plan + ${m.traced} traced sections, ${STATIONS} stations` : `lofted from profile + plan; canoe body ${f(m.L.canoeDepth * 100)}% of draft (assumed), ${STATIONS} stations`, 0.9 * m.u)}`;
  return svg(w, h, body, `${m.trace.name} loft`, m.u);
}

// ---- mesh ------------------------------------------------------------------

/** The bulwark as quads: up each side from the deck edge, and across its ends. */
function bulwarkQuads(m) {
  if (!m.bulwark.length) return [];
  const [x0, x1] = [m.bulwark[0][0], m.bulwark[m.bulwark.length - 1][0]];
  const xs = [x0, ...m.stationXs.filter((x) => x > x0 && x < x1), x1];
  const foot = (x, s) => [x, s * m.beam(x), m.top(x)];
  const cap = (x, s) => [x, s * m.beam(x), Math.max(m.top(x), interp(m.bulwark, x))];
  const across = (x) => [foot(x, -1), foot(x, 1), cap(x, 1), cap(x, -1)];
  const sides = xs
    .slice(1)
    .flatMap((x, i) => [1, -1].map((s) => [foot(xs[i], s), foot(x, s), cap(x, s), cap(xs[i], s)]));
  return [...sides, across(x0), across(x1)];
}

/** Each rudder as quads: a 3 in plate. */
const rudderQuads = (m) =>
  m.rudders.flatMap((outline) => finQuads({ outline, half: [[0, 0.125]] }));

/** An upright shape as quads: its outline at its half-breadth each side of the
 * centreline, each face a fan about its middle, and the edge between them. */
function finQuads({ outline, half }) {
  const at = ([x, z], s) => [x, s * interp(half, x), z];
  const mean = (k) => outline.reduce((sum, p) => sum + p[k], 0) / outline.length;
  const c = [mean(0), mean(1)];
  return outline.flatMap((p, i) => {
    const q = outline[(i + 1) % outline.length];
    const faces = [-1, 1].map((s) => [at(p, s), at(q, s), at(c, s), at(c, s)]);
    return [...faces, [at(p, -1), at(q, -1), at(q, 1), at(p, 1)]];
  });
}

/** A deck inside the bulwark, cambered: two strips, side to centreline. It
 * stands 0.3 ft clear of the plating, or its edge would show through. */
function sunkDeckQuads(m) {
  if (!m.sunkDeck) return [];
  const { side, centre } = m.sunkDeck;
  const at = (x) => {
    const lid = m.top(x) - 0.3;
    const z = Math.min(interp(side, x), lid);
    const y = Math.max(0, m.y(x, z) - 0.3);
    return { x, z, y, ridge: Math.max(z, Math.min(interp(centre, x), lid)), open: z < lid };
  };
  // Not where the stem or the counter has already risen past the deck, nor
  // down a raked stern: it ends one station past the last that clears it.
  const all = m.stationXs.map(at).filter(({ x, z }) => z > m.bottom(x));
  const clear = all.flatMap(({ open }, i) => (open ? [i] : []));
  const ends = all.slice(Math.max(0, clear[0] - 1), clear[clear.length - 1] + 2);
  // A step in the deck climbs in stages, to follow the flare beside it.
  const climbed = ends.flatMap((b, i) => {
    const a = ends[i - 1];
    if (!a || b.x - a.x > 0.1) return [b];
    return [0.25, 0.5, 0.75, 1].map((k) => {
      const z = a.z + (b.z - a.z) * k;
      const y = Math.max(0, m.y(b.x, z) - 0.3);
      return { x: b.x, z, y, ridge: a.ridge + (b.ridge - a.ridge) * k };
    });
  });
  return climbed.slice(1).flatMap((b, i) => {
    const a = climbed[i];
    return [1, -1].map((s) => [
      [a.x, s * a.y, a.z],
      [b.x, s * b.y, b.z],
      [b.x, 0, b.ridge],
      [a.x, 0, a.ridge],
    ]);
  });
}

/** Every x at which one of a tier's outlines turns. */
function tierXs({ half, inner = [], bottom, top }) {
  const [x0, x1] = [half[0][0], half[half.length - 1][0]];
  const xs = [...half, ...inner, ...bottom, ...top].map((p) => p[0]);
  return [...new Set(xs)].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b);
}

/** How far a tier's roof stands above its edge at x and y: a deck's camber has
 * one curve from end to end, so it is lower where the deck is narrow. */
const camber = (t, x, y) =>
  (t.crown * (interp(t.half, x) ** 2 - y ** 2)) / Math.max(...t.half.map((p) => p[1])) ** 2;

/** A tier's top on the centreline, aft to forward. */
const tierRidge = (t) => tierXs(t).map((x) => [x, interp(t.top, x) + camber(t, x, 0)]);

/**
 * A tier as [quad, part, underside] triples: walls between its bottom and top on its own
 * plan, a cambered roof and a flat underside. `walls` leaves only the walls:
 * 'sides', or 'all' with the ends. `innerHalfBreadth` makes it a pair, one
 * each side, as a lifeboat is. `tumblehome` leans the walls in, ft per ft.
 */
function tierQuads(t) {
  const STRIPS = 6;
  const xs = tierXs(t);
  const lo = (x) => interp(t.bottom, x);
  const hi = (x) => interp(t.top, x);
  const out = (x) => interp(t.half, x);
  const head = (x) => out(x) - (t.tumblehome ?? 0) * (hi(x) - lo(x));
  const inn = (x) => interp(t.inner, x);
  const roof = t.roof ?? 'deck';
  const quads = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const [a, b] = [xs[i], xs[i + 1]];
    for (const s of [1, -1]) {
      const wall = (foot, cap) =>
        quads.push([
          [
            [a, s * foot(a), lo(a)],
            [b, s * foot(b), lo(b)],
            [b, s * cap(b), hi(b)],
            [a, s * cap(a), hi(a)],
          ],
          t.part,
        ]);
      wall(out, head);
      if (!t.inner) continue;
      wall(inn, inn);
      for (const [z, part, under] of [
        [hi, roof],
        [lo, t.part, true],
      ])
        quads.push([
          [
            [a, s * inn(a), z(a)],
            [b, s * inn(b), z(b)],
            [b, s * out(b), z(b)],
            [a, s * out(a), z(a)],
          ],
          part,
          under,
        ]);
    }
    if (t.inner || t.walls) continue;
    const strips = t.crown ? STRIPS : 1;
    const at = (x, k) => {
      const y = head(x) * ((2 * k) / strips - 1);
      return [x, y, hi(x) + (t.crown ? camber(t, x, y) : 0)];
    };
    for (let k = 0; k < strips; k++)
      quads.push([[at(a, k), at(b, k), at(b, k + 1), at(a, k + 1)], roof]);
    quads.push([
      [
        [a, -out(a), lo(a)],
        [b, -out(b), lo(b)],
        [b, out(b), lo(b)],
        [a, out(a), lo(a)],
      ],
      t.part,
      true,
    ]);
  }
  if (t.walls === 'sides') return quads;
  for (const x of [xs[0], xs[xs.length - 1]]) {
    if (!t.inner) {
      // Strips whose tops follow the roof's camber and lean, so the end wall meets roof and sides.
      const strips = t.crown ? STRIPS : 1;
      const f = (k) => (2 * k) / strips - 1;
      const top = (k) => [x, head(x) * f(k), hi(x) + (t.crown ? camber(t, x, head(x) * f(k)) : 0)];
      const foot = (k) => [x, out(x) * f(k), lo(x)];
      for (let k = 0; k < strips; k++)
        if (out(x) > 0.005) quads.push([[foot(k), foot(k + 1), top(k + 1), top(k)], t.part]);
      continue;
    }
    for (const [y0, y1] of [
      [inn(x), out(x)],
      [-out(x), -inn(x)],
    ])
      if (y1 - y0 > 0.01)
        quads.push([
          [
            [x, y0, lo(x)],
            [x, y1, lo(x)],
            [x, y1, hi(x)],
            [x, y0, hi(x)],
          ],
          t.part,
        ]);
  }
  return quads;
}

/**
 * Both paddle wheels as [from, to, half-width] bars: rims, arms and the floats
 * that push the water. Only what hangs below the deck; the paddle box hides
 * the rest.
 */
function paddleBars(m) {
  if (!m.paddles) return [];
  const { axis, rims, floats, out, arms, under } = m.paddles;
  const frames = out;
  const at = (r, t, y) => [axis[0] + r * Math.sin(t), y, axis[1] - r * Math.cos(t)];
  // The angle from straight down at which radius r meets the deck.
  const limit = (r) => Math.acos(Math.max(-1, Math.min(1, (axis[1] - under) / r)));
  const bars = [];
  for (const s of [1, -1]) {
    for (const y of frames)
      for (const r of rims) {
        const n = 12;
        const t = (i) => limit(r) * ((2 * i) / n - 1);
        for (let i = 0; i < n; i++) bars.push([at(r, t(i), s * y), at(r, t(i + 1), s * y), 0.15]);
      }
    for (let i = 0; i < arms; i++) {
      const t = (2 * Math.PI * i) / arms;
      const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
      if (a >= limit(floats[0]) - 0.05) continue;
      for (const y of frames) bars.push([at(0.5, t, s * y), at(rims[0], t, s * y), 0.2]);
      // A float is a plank across the wheel, on edge: four bars side by side.
      for (const k of [1, 3, 5, 7]) {
        const r = floats[0] + ((floats[1] - floats[0]) * k) / 8;
        bars.push([at(r, t, s * out[0]), at(r, t, s * out[1]), (floats[1] - floats[0]) / 8]);
      }
    }
  }
  return bars;
}

/** The posts and booms, each side, as [quad, part] pairs. */
const postQuads = (m) =>
  m.posts.flatMap(({ foot, head, out, r, half, part }) =>
    [1, -1].flatMap((s) => {
      const quads = r
        ? funnelQuads({ axis: [foot, head], r, out: out.map((y) => s * y) }, 12)
        : barQuads([foot[0], s * out[0], foot[1]], [head[0], s * out[1], head[1]], half);
      return quads.map((q) => [q, part]);
    }),
  );

/** A funnel or a round post as quads and a flat top: a cylinder about its raked
 * axis, or a cone where the radii at foot and head differ. */
function funnelQuads({ axis: [a, b], r, out = [0, 0] }, n = 16) {
  const [r0, r1] = [r].flat().length === 2 ? r : [r, r];
  const ring = ([x, z], y, r) =>
    Array.from({ length: n }, (_, i) => {
      const t = (2 * Math.PI * i) / n;
      return [x + r * Math.cos(t), y + r * Math.sin(t), z];
    });
  const [lo, hi] = [ring(a, out[0], r0), ring(b, out[1], r1)];
  const sides = lo.map((p, i) => [p, lo[(i + 1) % n], hi[(i + 1) % n], hi[i]]);
  const c = [b[0], out[1], b[1]];
  return [...sides, ...hi.map((p, i) => [p, hi[(i + 1) % n], c, c])];
}

/** Mesh colours, 0..1: the drawing's paints. */
const MESH = {
  topsides: [0.08, 0.19, 0.31],
  bottom: [0.61, 0.23, 0.18],
  deck: [0.85, 0.81, 0.72],
  house: [0.94, 0.91, 0.86],
  rig: [0.35, 0.39, 0.44],
};

/** A box of half-width w along the segment A..B, both 3D points in feet, as quads. */
function barQuads(A, B, w) {
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
  const len = Math.hypot(...d);
  if (len < 1e-6) return [];
  const u = d.map((c) => c / len);
  // Two unit vectors across the bar: athwartships when it lies in the
  // centreline plane, else whatever is perpendicular.
  const pick = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const n1 = [
    u[1] * pick[2] - u[2] * pick[1],
    u[2] * pick[0] - u[0] * pick[2],
    u[0] * pick[1] - u[1] * pick[0],
  ];
  const l1 = Math.hypot(...n1);
  const a = n1.map((c) => (c / l1) * w);
  const n2 = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
  const l2 = Math.hypot(...n2);
  const b = n2.map((c) => (c / l2) * w);
  const ring = (P) =>
    [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(([sa, sb]) => P.map((c, k) => c + sa * a[k] + sb * b[k]));
  const ra = ring(A);
  const rb = ring(B);
  const sides = ra.map((p, k) => [p, rb[k], rb[(k + 1) % 4], ra[(k + 1) % 4]]);
  return [...sides, [...ra].reverse(), rb];
}

/** The same box, into a mesh part. */
function bar(part, A, B, w) {
  for (const q of barQuads(A, B, w)) part.quad(...q);
}

class Part {
  constructor(scale) {
    this.pos = [];
    this.s = scale;
  }
  tri(a, b, c) {
    for (const p of [a, b, c]) this.pos.push(...this.s(p));
  }
  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
}

/**
 * The loft as a glTF binary in the Benchy convention (MODELS.md): Z up, bow
 * on +X, half-length units, the waterline at z = 0 and the keel below it.
 * True aspect, feet all round, so a 12 ft beam is 12 ft and the mast stands
 * where the drawing puts it. The root node's extras carry `waterlineZ`, so
 * placement floats her instead of standing her on her keel, and `hullX`, the
 * hull's own extent, so a bowsprit or a boomkin does not shorten her when
 * the mesh is fitted to a length.
 */
function loftGlb(m) {
  const k = 2 / m.loa;
  const toModel = ([x, y, z]) => [(x - m.loa / 2) * k, y * k, z * k];
  const parts = Object.fromEntries(Object.keys(MESH).map((n) => [n, new Part(toModel)]));
  const rings = m.stationXs.map((x) => m.section(x).map(([y, z]) => [x, y, z]));
  for (const side of [1, -1])
    for (let i = 0; i < rings.length - 1; i++)
      for (let j = 0; j < SECTION; j++) {
        const q = [rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]].map(
          ([x, y, z]) => [x, side * y, z],
        );
        const zMid = q.reduce((s, p) => s + p[2], 0) / 4;
        const xMid = q.reduce((s, p) => s + p[0], 0) / 4;
        const wet = zMid < interp(m.boottop, xMid);
        (wet ? parts.bottom : parts.topsides).quad(...(side > 0 ? q : [...q].reverse()));
      }
  for (const q of sunkDeckQuads(m)) parts.deck.quad(...q);
  for (let i = 0; i < rings.length - 1 && !m.sunkDeck; i++) {
    const [a, b] = [rings[i][0], rings[i + 1][0]];
    parts.deck.quad(
      [a[0], -a[1], a[2]],
      [b[0], -b[1], b[2]],
      [b[0], b[1], b[2]],
      [a[0], a[1], a[2]],
    );
  }
  // The ends: a transom or a counter's tip is a flat face across the end
  // ring; a stem's ring has no breadth and closes on itself.
  for (const ring of [rings[0], rings[rings.length - 1]]) {
    if (Math.max(...ring.map(([, y]) => y)) < 0.01) continue;
    const x = ring[0][0];
    const wet = interp(m.boottop, x);
    for (let j = 0; j < SECTION; j++) {
      const [a, b] = [ring[j], ring[j + 1]];
      const part = (a[2] + b[2]) / 2 < wet ? parts.bottom : parts.topsides;
      part.quad([x, a[1], a[2]], [x, b[1], b[2]], [x, -b[1], b[2]], [x, -a[1], a[2]]);
    }
  }
  for (const h of m.houseX.keys()) {
    const hx = m.houseXs(h, 12);
    const n = hx.length - 1;
    const box = (x) => ({ w: m.houseHalf(h, x), floor: m.top(x), top: interp(m.houseTop[h], x) });
    for (let i = 0; i < n; i++) {
      const [xa, xb] = [hx[i], hx[i + 1]];
      const A = box(xa);
      const B = box(xb);
      parts.house.quad([xa, -A.w, A.top], [xb, -B.w, B.top], [xb, B.w, B.top], [xa, A.w, A.top]);
      for (const s of [1, -1])
        parts.house.quad(
          [xa, s * A.w, A.floor],
          [xb, s * B.w, B.floor],
          [xb, s * B.w, B.top],
          [xa, s * A.w, A.top],
        );
    }
    for (const x of [hx[0], hx[n]]) {
      const E = box(x);
      parts.house.quad([x, -E.w, E.floor], [x, E.w, E.floor], [x, E.w, E.top], [x, -E.w, E.top]);
    }
  }
  for (const q of rudderQuads(m)) parts.bottom.quad(...q);
  for (const t of m.tiers) for (const [q, part] of tierQuads(t)) parts[part].quad(...q);
  for (const [a, b, w] of paddleBars(m)) bar(parts.rig, a, b, w);
  for (const [q, part] of postQuads(m)) parts[part].quad(...q);
  for (const n of m.fins) for (const q of finQuads(n)) parts[n.part].quad(...q);
  for (const q of bulwarkQuads(m)) parts.topsides.quad(...q);
  for (const q of m.funnels.flatMap((fn) => funnelQuads(fn))) parts.rig.quad(...q);
  // `profile.staffs` names the rig's flagstaffs: gear, so that no light is
  // seated on one (sceneProfile.ts's isGear).
  const staffs = { rig: new Part(toModel) };
  for (const [name, [a, b]] of Object.entries(m.rig))
    bar(
      m.trace.profile.staffs?.includes(name) ? staffs.rig : parts.rig,
      [a[0], 0, a[1]],
      [b[0], 0, b[1]],
      SPAR.test(name) ? (m.L.spar ?? 0.18 * m.u) : 0.04 * m.u,
    );
  return glb(parts, m.trace.name, {
    generator: 'nav-wright scripts/sailboat-lines.mjs',
    colours: MESH,
    extras: { waterlineZ: 0, hullX: [-1, 1], loaFt: m.loa },
    gear: staffs,
  });
}

const ids = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(DIR)
      .filter((n) => n.endsWith('.json'))
      .map((n) => n.slice(0, -5));
for (const id of ids) {
  const m = model(JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8')));
  const out = {
    profile: profileSvg(m),
    plan: planSvg(m),
    bodyplan: bodyPlanSvg(m),
    loft: loftSvg(m),
  };
  for (const [k, s] of Object.entries(out)) writeFileSync(join(DIR, `${id}-${k}.svg`), s);
  const bytes = loftGlb(m);
  writeFileSync(join(MODELS, `${id}.glb`), bytes);
  const spars = Object.values(m.rig)
    .flat()
    .map((p) => p[0]);
  const sparred = Math.max(m.loa, ...spars) - Math.min(0, ...spars);
  console.log(
    `${id}: sparred ${f(sparred)} ft (spec ${m.trace.specs.sparredLengthFt ?? '-'}), LWL ${f(m.wlFwd - m.wlAft)} ft (spec ${m.trace.specs.lwlFt ?? '-'}), draft ${f(m.draft)} ft (spec ${m.trace.specs.draftFt}), ${f(1 / m.ftPerPx)} px/ft, ${(bytes.length / 1024).toFixed(0)} KB glb`,
  );
}

// The catalog sidecar beside each mesh, models/<id>.json
// (docs/design/mesh-catalog.md): the trace's own specs in metres. Only the
// bowsprit and boomkin are features; every other rig line is a spar or wire
// the mesh shows as part of the sails. Two of the sailing vessels had no
// engine: the trace json does not say, so that fact lives here. A vessel that
// is not a sailing vessel names her own propulsion, features and AIS type in
// the trace's `record`.
const UNPOWERED = new Set(['wyoming', 'thomas-w-lawson']);
{
  const FT = 0.3048;
  const round = (x) => Math.round(x * FT * 100) / 100;
  for (const id of ids) {
    const {
      name,
      sources,
      specs: s,
      profile,
      record: own,
    } = JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
    const loaM = round(s.loaFt);
    const shows = ['sails'];
    if (profile.rig.bowsprit) shows.push('bowsprit');
    const record = {
      file: `${id}.glb`,
      name,
      kind: 'traced',
      fidelity: 'traced',
      source: {
        trace: `docs/research/sailboat-lines/${id}.json`,
        url: sources.page,
        license: 'AGPL-3.0',
      },
      hullForm: [s.rig, s.hull].filter(Boolean).join(', '),
      ...(s.rig ? { rig: s.rig } : {}),
      propulsion: UNPOWERED.has(id) ? ['sail'] : ['sail', 'power'],
      shows,
      loaM,
      beamM: round(s.beamFt),
      draftM: round(s.draftFt),
      nominal: false,
      fitLengthM: [Math.round(loaM * 0.8), Math.round(loaM * 1.25)],
      aisType: 36,
      ...own,
    };
    writeFileSync(join(MODELS, `${id}.json`), JSON.stringify(record, null, 2) + '\n');
  }
}
