# Agent decisions

Append-only. Each entry is a call an agent made in pencil: a default it took
under the one-way-door test, with its undo. Written by `agent-decision`; the
heading is the UTC stamp, so `agent_decisions.md#<stamp>` links one entry.

### 20261016t022902z
- nav-wright B2: install line changed to 'npm install nav-wright'; undo: revert README commit 2b4ea1f (no PR, branch claude/B2-1016)

### 20261016t204444z
- nav-wright#54 slice 3: fact:wig routes to wingInGround after the propulsion checks and before the length bands, so an activity or sail fact outranks it Undo: move the fact:wig line in selectHull above the activity checks (no PR, branch claude/nw54-s3-1016p2)

### 20261016t204450z
- nav-wright#54 slice 3: the generic RAM hull (activity:ram) is drawn as a 60 m buoy tender with a crane over the quarter Undo: redraw restrictedAbility in src/hulls.tsx and rerun npm run models (no PR, branch claude/nw54-s3-1016p2)

### 20261016t204453z
- nav-wright#54 slice 3: the dive-support hull draws no Code A flag, because no hull draws flags yet Undo: draw a flag in the diveSupport profile when flags arrive for the other hulls (no PR, branch claude/nw54-s3-1016p2)

### 20261016t204456z
- nav-wright#54 slice 3 resume: wip commit 6ae3d14 was the styles slice, already merged with more as #106, so slice 3 started fresh from origin/main and did not build on it Undo: cherry-pick 6ae3d14 onto the branch (no PR, branch claude/nw54-s3-1016p2)

### 20261017t034912z
- Silhouette colour is the 2D hull hint fill #3a4a60, readable on a black sky. Undo: change SILHOUETTE_COLOR in src/silhouette.ts ([#120](https://github.com/mark-brannan/nav-wright/pull/120))

### 20261017t034921z
- The 3D view gets an opt-in seascape: a flat sea disc at the waterline in the 2D seascape's near colour #0a1424, driven by the playground's one seascape checkbox. Undo: drop the seascape prop and the Sea mesh from BearingModelView/BenchyModel ([#120](https://github.com/mark-brannan/nav-wright/pull/120))

### 20261017t034925z
- The spec block is built from the spec plus the placed lights: deck raised to the sidelights, a mast per light station and a yard to each outboard light, since the spec alone cannot hold Annex I heights or yard lights. Undo: rework specBlock in src/specBlock.ts ([#120](https://github.com/mark-brannan/nav-wright/pull/120))

### 20261017t034930z
- Silhouette B and C draw lights at their analytic spec positions (lightPosition), not re-seated by anchorLights. Undo: seat block lights with anchorLights in BlockHull's positions memo ([#120](https://github.com/mark-brannan/nav-wright/pull/120))

### 20261017t034934z
- Silhouette C feathers with 8 outward shells reaching 0.08 half-length, the block itself at full hull-hint opacity; no screen-space blur. Undo: change SOFT_LAYERS/SOFT_REACH in src/BenchyModel.tsx, or swap in a blur pass ([#120](https://github.com/mark-brannan/nav-wright/pull/120))

### 20261017t034939z
- The silhouette keeps the 3D view's perspective camera at tilt 0 rather than an orthographic one. Undo: give BenchyModel an orthographic camera when silhouette is set ([#120](https://github.com/mark-brannan/nav-wright/pull/120))

### 20261017t034943z
- Playground defaults the silhouette variant to All three side by side, and puts theta in the URL alongside view and variant. Undo: change initialVariant and drop set('theta', ...) in playground/main.tsx ([#120](https://github.com/mark-brannan/nav-wright/pull/120))

### 20261017t034947z
- Silhouette A uses whichever mesh the playground's 3D model picker holds (the hull's loft by default). Undo: pass a different modelUrl to the mesh silhouette in playground/main.tsx ([#120](https://github.com/mark-brannan/nav-wright/pull/120))

### 20261106t081857z
- nav-wright B5: between §10 bands the vertical fall is linear, from 100% at ±5° to the band's minimum at its edge (a lantern that just meets §10). Undo: change verticalIntensity ([#168](https://github.com/mark-brannan/nav-wright/pull/168))

### 20261106t081908z
- nav-wright B5: past the last §10 band a light falls linearly to nothing over 6.5° (§10(a), gone at 14°) and 15° (§10(b), gone at 40°), the research note's panel 5 end points. Undo: change VERTICAL_TAIL_DEG ([#168](https://github.com/mark-brannan/nav-wright/pull/168))

### 20261106t081919z
- nav-wright B5: every light takes one elevation, from the orbit centre (tilt and heel), not from its own height. Undo: compute elevation per light in lightIntensity ([#168](https://github.com/mark-brannan/nav-wright/pull/168))

### 20261106t081931z
- nav-wright B5: heel is positive to starboard, slider ±45 step 1, tips the whole model; arcs stay judged on theta, not re-projected into the heeled frame. Undo: change heelRotation or MAX_HEEL ([#168](https://github.com/mark-brannan/nav-wright/pull/168))

### 20261106t081941z
- nav-wright B5: §10(b) covers every light of a sailing vessel underway; §10(a) everything else, a sailing vessel at anchor included. Undo: change when/except_when in VERTICAL_SECTORS ([#168](https://github.com/mark-brannan/nav-wright/pull/168))

### 20261106t081953z
- nav-wright B5: §10 figures hand-typed rather than bumping the colregs pin from v0.3.9, which could move goldens. Undo: bump colregs to v0.3.10+ and read sectors.vertical ([#168](https://github.com/mark-brannan/nav-wright/pull/168))

### 20261106t082004z
- nav-wright B5: the vertical-sector fieldset sits last in the playground panel so the 12 renders stay byte-identical. Undo: move the fieldset ([#168](https://github.com/mark-brannan/nav-wright/pull/168))

### 20261106t085214z
- Filament bleed: the share runs linearly across a band centred on the division and the two sides sum to one. Undo: change filamentShare ([#169](https://github.com/mark-brannan/nav-wright/pull/169))

### 20261106t085231z
- Filament bleed: at a division the bleed replaces the Annex I 9(a) edge profile, a hard cut beyond the band; an edge no other member shares keeps the profile. Undo: drop the hard-cut branch in filamentIntensity ([#169](https://github.com/mark-brannan/nav-wright/pull/169))

### 20261106t085254z
- Filament bleed: a fixture is sourceEntry, fx and z, the key mergeLanterns uses. Undo: change fixtureOf ([#169](https://github.com/mark-brannan/nav-wright/pull/169))

### 20261106t085312z
- Filament bleed: the slider runs 0 to 10 degrees in steps of 0.5, with no recommended on value. Undo: change MAX_FILAMENT_BLEED or the step ([#169](https://github.com/mark-brannan/nav-wright/pull/169))

### 20261106t085330z
- Filament bleed: tricolour members keep their placed seats, so close up the bleed reads as two beads under shared halos. Undo: co-locate a fixture's members in placement ([#169](https://github.com/mark-brannan/nav-wright/pull/169))

### 20261106t085343z
- Filament bleed: the new playground fieldset sits last in the panel so renders stay byte-identical. Undo: move the fieldset ([#169](https://github.com/mark-brannan/nav-wright/pull/169))

### 20261106t093526z
- Screen skew moves only the sidelight's bow edge ([#170](https://github.com/mark-brannan/nav-wright/pull/170))

### 20261106t093544z
- Screen skew is one signed knob: one sidelight at a time ([#170](https://github.com/mark-brannan/nav-wright/pull/170))

### 20261106t093602z
- Combined lanterns are not skewed; no screen ([#170](https://github.com/mark-brannan/nav-wright/pull/170))

### 20261106t093620z
- Salt applies to every sidelight incl. combined members ([#170](https://github.com/mark-brannan/nav-wright/pull/170))

### 20261106t093638z
- Tired bulb applies to white lights only ([#170](https://github.com/mark-brannan/nav-wright/pull/170))

### 20261106t093659z
- Defect figures are look judgement: 0.6 dims, x2.5 salt halo, #ffb000 tired white ([#170](https://github.com/mark-brannan/nav-wright/pull/170))

### 20261106t093717z
- Light colour override carried on HaloProfile.color ([#170](https://github.com/mark-brannan/nav-wright/pull/170))

### 20261106t093735z
- Defects fieldset last in the panel ([#170](https://github.com/mark-brannan/nav-wright/pull/170))

### 20261117t094157z
- situationToScene leaves the CPA marker out when geo:tcpa_s is negative (a CPA already past) Undo: drop tcpaS >= 0 in situationToScene and word the label for a past CPA ([#163](https://github.com/mark-brannan/nav-wright/pull/163#discussion_r4597771757)) ([#163](https://github.com/mark-brannan/nav-wright/pull/163))

### 20261117t094743z
- a single lantern under soft sector edges takes its brightest member's colour and the members' sum capped at 1 Undo: drop the intensity branch in mergeLanterns (src/lantern.ts) ([#164](https://github.com/mark-brannan/nav-wright/pull/164))

### 20261117t094757z
- issue 47 item 3 is read as a consumer may set text in a light colour: the AA test holds the four exported colours to 4.5:1 as text on the two night grounds, though the library draws no such text Undo: untick item 3 in issue 47 and say which text it means ([#164](https://github.com/mark-brannan/nav-wright/pull/164))

### 20261117t095543z
- 27(f) fore-yard lights follow the foremast-head light down but stop at the sidelights' height, so none is drawn under the deck line Undo: lift the masthead over the 27(f) lights, reading 2(a)(i)'s 12 m as a permission, as the column block does ([#162](https://github.com/mark-brannan/nav-wright/pull/162))

### 20261117t210917z
- Oar hulls by length band: open <10 m or no length, dragon boat 10-18, longship 18-34, trireme 34-70, tessarakonteres 70+; dragon boat counted as oars; tessarakonteres as twin hulls; longship under oars without shields; dragon-boat loft variants carry a drum fitting Undo: edit selectHull bands ([#180](https://github.com/mark-brannan/nav-wright/pull/180))

### 20261117t211022z
- mesh projections ship in models/, in hull half-length units, profile from starboard, plan bow up; MODELS.md section deferred to avoid #180's file Undo: move the SVGs out of models/ or change the units ([#181](https://github.com/mark-brannan/nav-wright/pull/181))

### 20261211t130402z
- nav-wright#198 day bearing views: sea always drawn by day, hull solid (hint and range are moonlight), sky/sea night-only, unlit lenses in arc only, no empty note by day, 3D day no pan and DAY_GROUND colours nav-wright#198 2D sea: recolours only (seascape still gates it at night), foot at SEA_FOOT 0.3; presets survive hull change, cleared by rule pick or hand toggle, in URL as ?unlawful; copy-as-props adds time day; PR picture in an add-then-remove commit pair ([#198](https://github.com/mark-brannan/nav-wright/pull/198))

### 20261211t132920z
- hullMeshCheck reads shipped models/ meshes Z-up with the +X heading only; raw files still try both headings Undo: drop knownBow ([#199](https://github.com/mark-brannan/nav-wright/pull/199))

### 20261211t132940z
- a hull's meshes are its lofts loft-<id>*.glb; MODELS.md mesh-check rows and paragraph updated beside the card's named files Undo: revert MODELS.md hunk ([#199](https://github.com/mark-brannan/nav-wright/pull/199))

### 20261213t003753z
- The hull deck datum is the drawn sheer (top of the lowest hull-filled shape, as the lofter reads it), leaving out stem and stern posts on the longship, trireme and tessarakonteres and reading the raised fore part of diveSupport and restrictedAbility as a forecastle, so the datum there runs the working deck under it. Undo: edit the deck arrays in src/hulls.tsx ([#205](https://github.com/mark-brannan/nav-wright/pull/205))

### 20261213t003806z
- Annex I's 'above the gunwale' (2(c), 2(d), 2(i)(ii)) is measured from the same deck line as 'above the hull'. Undo: give HullSpec a separate gunwale line ([#205](https://github.com/mark-brannan/nav-wright/pull/205))

### 20261213t005024z
- Sternlight and sidelight anchors that sat below the deck are moved onto the deck edge (rounded up to 0.01 z), not above it. Undo: per-hull sternZ and sideLightZ values in src/hulls.tsx ([#205](https://github.com/mark-brannan/nav-wright/pull/205))

### 20261213t005042z
- heightM is always set once a length and geometry are known; a hand-built HullSpec with a light below its own deck gets a negative height. Undo: restore the m >= 0 guard in applyAnnexI's final pass ([#205](https://github.com/mark-brannan/nav-wright/pull/205))

### 20261213t021643z
- exposure is in stops; bloom threshold defaults to 0 so red sidelights bloom; post pass works on the finished 8-bit frame to keep the first notch true to today's picture; the compare view's today panel carries no exposure or bloom ([#207](https://github.com/mark-brannan/nav-wright/pull/207))

### 20261213t033605z
- B6 reflection knob defaults: chop 0.4, streak 2, blend 0; wave model and art-directed brightness as listed under Pencil in the PR body ([#210](https://github.com/mark-brannan/nav-wright/pull/210))

### 20261213t053109z
- projected style: one mesh per hull, loft-<id>.glb, the 3D view's pick projected style: lights stay at HullSpec stations, projection fitted to spec stern-to-bow projections ship as a generated module src/meshDrawings.ts in the main bundle (16 KB gz) mesh paints at 0.4 over hull fill by night, 1 by day; no sails; bearing hint stays on the line drawing Undo: edit meshFor in scripts/mesh-projections.mjs; npm run projections ([#212](https://github.com/mark-brannan/nav-wright/pull/212))

### 20261215t032716z
- Read card 1797302201bc70385b's 'masthead' fault as the towing-light count searoom#336 names; masthead 2/3 already right on main, locked with tests Undo: revert or re-scope ([#213](https://github.com/mark-brannan/nav-wright/pull/213))

### 20261215t032722z
- Did not take the card's 'two masthead lights always' default: engine gives no 24(a)(i) masthead with tow length unknown; renderer draws the display it is given Undo: add renderer default ([#213](https://github.com/mark-brannan/nav-wright/pull/213))

### 20261215t044709z
- The hand-typed deck arrays and per-rule rise(fx) stay, held to each drawing by test/hullDeck.test.tsx; maxims-check's DRY and SOLID breaks declared in the body's Pencil. Undo: derive deck from the drawn path ([#205](https://github.com/mark-brannan/nav-wright/pull/205))

### 20261225t013336z
- Named the shared slider limits FLASH_ON_BOUNDS in playground/urlState.ts Undo: revert the export, inline 0.05 and 2 again ([#203](https://github.com/mark-brannan/nav-wright/pull/203))

### 20261225t025617z
- Arcs view day-shape legend goes to the bottom left, not below the angle readout Day ink #0b1526 with no style, white on painted, moonlit and projected, #1d2a38 on plate The day-shape legend's own text stays black on styled grounds Undo: revert the PR ([#220](https://github.com/mark-brannan/nav-wright/pull/220))

### 20261225t032131z
- dropped 'beamy' rather than replacing it with 'narrow' README states that towGroupFromRecords does not combine a 24(f) group's lights; code left as is corrected the same 'own lawful display' wording in towScene's source and test headers Undo: revert the PR ([#221](https://github.com/mark-brannan/nav-wright/pull/221))

### 20261225t034317z
- TowBearingView's scale fits each bearing rather than staying fixed every hull of the tow is seen from one relative bearing, a distant viewer TowBearingView heights use the metres the lights were placed in Undo: revert the PR ([#222](https://github.com/mark-brannan/nav-wright/pull/222))

### 20261226t181803z
- Gear light and cone stand astern on the centreline, with no length too; 27(d) day shapes moved to the lights' station; the 3D view carries both with the mast lights Undo: change gearStation / sideStation in src/annexI.ts ([#227](https://github.com/mark-brannan/nav-wright/pull/227))

### 20261226t191305z
- masts run down through a deckhouse where the light rides below its roof dredger and buoy tender after masts raised above their lights to keep one clearly tallest mast 3D stack seating rule left as is Undo: revert the PR ([#229](https://github.com/mark-brannan/nav-wright/pull/229))

### 20261226t201744z
- the tug's trace sits in docs/research/sailboat-lines with the sailing vessels the tug's rudder is its own plate, not part of the lofted hull the tug's wheelhouse is where the 1997 survey found it, not as built Undo: git revert ([#231](https://github.com/mark-brannan/nav-wright/pull/231))

### 20261226t213614z
- Shenandoah mesh carries the mast and boom the survey draws from a historic photograph; stack square, flying bridge as wide as the house; boot-top 0.3 ft above the scribed waterline; sternpost plumb; navy hull as the other traced vessels Undo: edit docs/research/sailboat-lines/shenandoah.json and run npm run models ([#233](https://github.com/mark-brannan/nav-wright/pull/233))

### 20261227t042751z
- In the bearing view a parent that clamps the tilt it is given stops the orbit at its own clamp; with no onTilt the view goes over the pole unbounded Undo: revert f8777da and 08053b4 ([#214](https://github.com/mark-brannan/nav-wright/pull/214#discussion_r5064455106)) ([#214](https://github.com/mark-brannan/nav-wright/pull/214))

### 20261227t130532z
- A flat view zooms out at the same shape to hold a high light, so the page layout holds still and a short vessel's hull draws smaller. Undo: frameHolding in src/frame.ts ([#237](https://github.com/mark-brannan/nav-wright/pull/237))

### 20261227t130536z
- The profile keeps the frame grown for her lights by day too, so she keeps her size between day and night. Undo: pass no lights to frameHolding by day in src/ProfileView.tsx ([#237](https://github.com/mark-brannan/nav-wright/pull/237))

### 20261227t211434z
- With no length stated the gear cone and the 27(d) shapes drop the Annex I 4 citation; they do not move to 2 m on the assumed hull Undo: directionBasis in src/shapes.ts ([#238](https://github.com/mark-brannan/nav-wright/pull/238))

### 20261227t211447z
- goldens history: copied the script per repo as searoom and portolani do, rather than moving the three to one shared workflow Undo: revert the PR ([#239](https://github.com/mark-brannan/nav-wright/pull/239))

### 20261227t215341z
- goldens history: shared as a reusable workflow in mark-brannan/.github with a caller in nav-wright; this replaces the earlier call to copy the script Undo: revert both PRs ([#239](https://github.com/mark-brannan/nav-wright/pull/239))

### 20261227t215645z
- Holding-branch previews: prefix hold/, at most four previews, copied into nav-wright rather than a shared workflow, no delete trigger Undo: one follow-up PR in nav-wright ([#240](https://github.com/mark-brannan/nav-wright/pull/240))

### 20261230t052037z
- nav-wright names colregs-engine by caret range ^0.1.14, as searoom does, not an exact version nav-wright's dev-only colregs stays on its GitHub tag v0.3.11 in this PR Undo: revert the PR (no PR, branch main)

### 20261230t060611z
- The cargo ship traced is American Racer, a break-bulk ship of 1964 Undo: revert the PR (no PR, branch main)

### 20261231t110241z
- viewFrame speed-up builds the convex hulls in beforeAll, not in the first test that needs them (no PR, branch main)
