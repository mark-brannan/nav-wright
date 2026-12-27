// The boat from abeam, lights glowing in place. Starboard side by default;
// `side="port"` mirrors it, bow to the left.

import type { ReactElement, ReactNode } from 'react';
import type { FactRecord } from 'colregs-engine';
import { SCENE_FRAME, frameHolding, viewBox } from './frame.js';
import type { Hull } from './hulls.js';
import { PX, PZ } from './hulls.js';
import type { PlacedLight } from './placement.js';
import type { SceneLabels } from './labels.js';
import { defaultSceneLabels } from './labels.js';
import { Glow, UnlitLantern } from './svg.js';
import type { HullStyle } from './hullStyles.js';
import { StyledProfile, styleForTime, useHullStylePaint } from './hullStyles.js';
import type { PlacedShape } from './shapes.js';
import { ProfileShapes } from './shapeMarks.js';

// The starboard drawing, flipped bow-to-left for the port side; no wrapper otherwise.
function Mirror({ on, children }: { on: boolean; children: ReactNode }): ReactElement {
  return on ? <g transform="translate(440 0) scale(-1 1)">{children}</g> : <>{children}</>;
}

const lampR = (l: PlacedLight) => (l.lightId === 'light:deck_lights' ? 9 : 5);

export function ProfileView({
  hull,
  placed,
  facts,
  labels = defaultSceneLabels,
  style,
  time = 'night',
  shapes,
  dayLights = 'hidden',
  side = 'starboard',
}: {
  hull: Hull;
  placed: PlacedLight[];
  facts: FactRecord;
  labels?: SceneLabels;
  /** Paint the hull in one of `hullStyles`. Default: the base drawing. */
  style?: HullStyle;
  /** `day` switches the ground to daylight, hides the lights and draws `shapes`. Default: night. */
  time?: 'day' | 'night';
  /** Day shapes from `placeShapes`, drawn on the mast when `time` is `day`. */
  shapes?: PlacedShape[];
  /** By day, `hidden` draws no lights; `unlit` draws each as an unlit lantern, lens colour and no glow. Default: hidden. */
  dayLights?: 'hidden' | 'unlit';
  /** Which side is toward the viewer; lights on the far side are dimmed. */
  side?: 'starboard' | 'port';
}): ReactElement {
  const day = time === 'day';
  const port = side === 'port';
  const position = facts['fact:position'];
  const anchored = position === 'position:anchored';
  // A styled sailing hull sets its sails only underway, never at anchor,
  // moored or aground.
  const underway = position === undefined || position === 'position:underway';
  const paint = useHullStylePaint(style, 'profile', time);
  // held by day too, lights drawn or not, so she keeps her size into the night
  const f = frameHolding(
    SCENE_FRAME,
    placed.map((l) => ({ y: PZ(l.z), r: lampR(l) })),
  );
  return (
    <svg
      viewBox={viewBox(f)}
      role="img"
      aria-label={labels.profileAlt}
      className="scene-svg"
      style={paint.vars}
    >
      {paint.defs}
      <Mirror on={port}>
        <rect x={f.x} y={f.y} width={f.w} height={f.h} fill="var(--sea-night)" />
        {/* horizon + waterline */}
        <line
          x1={f.x}
          y1={PZ(0)}
          x2={f.x + f.w}
          y2={PZ(0)}
          stroke="var(--waterline)"
          strokeWidth="1"
        />
        <rect x={f.x} y={PZ(0)} width={f.w} height={240 - PZ(0)} fill="var(--sea-below)" />
        {anchored && (
          <line
            x1={PX(hull.spec.bowX)}
            y1={PZ(0.14)}
            x2={PX(hull.spec.bowX) + 26}
            y2={238}
            stroke="var(--rig-stroke)"
            strokeWidth={1}
            strokeDasharray="3 4"
          />
        )}
        {style ? (
          <StyledProfile
            hull={hull}
            style={styleForTime(style, time)}
            uid={paint.uid}
            sails={underway}
          />
        ) : (
          <hull.Profile />
        )}
        {!day &&
          placed.map((l) => (
            <Glow
              key={l.key}
              x={PX(l.fx) + (port ? -l.py : l.py) * 10}
              y={PZ(l.z)}
              color={l.color}
              flashing={l.character === 'flashing'}
              dim={port ? l.py > 0.05 : l.py < -0.05}
              r={lampR(l)}
            />
          ))}
        {day &&
          dayLights === 'unlit' &&
          placed.map((l) => (
            <UnlitLantern
              key={l.key}
              x={PX(l.fx) + (port ? -l.py : l.py) * 10}
              y={PZ(l.z)}
              color={l.color}
              r={l.lightId === 'light:deck_lights' ? 4 : 3}
            />
          ))}
        {day && shapes && <ProfileShapes shapes={shapes} />}
      </Mirror>
    </svg>
  );
}
