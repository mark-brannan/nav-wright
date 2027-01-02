# Changelog

## [0.1.16](https://github.com/mark-brannan/nav-wright/compare/v0.1.15...v0.1.16) (2027-01-02)


### Added

* **models:** a real cargo ship, American Racer, lofted from her lines ([#243](https://github.com/mark-brannan/nav-wright/issues/243)) ([13eb3fb](https://github.com/mark-brannan/nav-wright/commit/13eb3fba4b1c66a9ee461c09320a24d582a343c2))


### Fixed

* **models:** Eureka's drawings show two masts and her paddle wheels ([#235](https://github.com/mark-brannan/nav-wright/issues/235)) ([b829d0a](https://github.com/mark-brannan/nav-wright/commit/b829d0a6f4eb705b6ae8d0107844dc52cf51d250))
* **shapes:** the day shapes cite Annex I 4 only when a length is stated ([#238](https://github.com/mark-brannan/nav-wright/issues/238)) ([fba6c87](https://github.com/mark-brannan/nav-wright/commit/fba6c87420e336ad7299e0558ea7b39821efb5ee))
* **views:** the flat views' frames grow to hold every placed light ([#237](https://github.com/mark-brannan/nav-wright/issues/237)) ([2dd434b](https://github.com/mark-brannan/nav-wright/commit/2dd434bc0eb8b792ed8136a7a495f380279ead02))

## [0.1.15](https://github.com/mark-brannan/nav-wright/compare/v0.1.14...v0.1.15) (2026-12-27)


### Added

* **bearing-model:** tilt past the pole in the bearing view's own orbit rig ([#117](https://github.com/mark-brannan/nav-wright/issues/117)) ([#214](https://github.com/mark-brannan/nav-wright/issues/214)) ([e9f3b95](https://github.com/mark-brannan/nav-wright/commit/e9f3b958a9c0c30c904967005afd4177dda0ba0a))

## [0.1.14](https://github.com/mark-brannan/nav-wright/compare/v0.1.13...v0.1.14) (2026-12-27)


### Added

* **models:** a real ferry, Eureka, lofted from her surveyed lines ([#232](https://github.com/mark-brannan/nav-wright/issues/232)) ([cabf610](https://github.com/mark-brannan/nav-wright/commit/cabf6100eb156efea151dde9c50aec74cbc0891c))
* **models:** a real fishing vessel, the purse seiner Shenandoah ([#233](https://github.com/mark-brannan/nav-wright/issues/233)) ([1d3dc8f](https://github.com/mark-brannan/nav-wright/commit/1d3dc8fc299af3d8c8276240920902db5212bf16))
* **models:** a real tug, Hercules, lofted from her surveyed lines ([#231](https://github.com/mark-brannan/nav-wright/issues/231)) ([3867b83](https://github.com/mark-brannan/nav-wright/commit/3867b83aa4d08f3cd09217d55a5651e356c154d1))


### Fixed

* **hulls:** every masthead light stands on a mast ([#229](https://github.com/mark-brannan/nav-wright/issues/229)) ([ccf4fd8](https://github.com/mark-brannan/nav-wright/commit/ccf4fd89aa2a4ed1ef057904deccacd10fb06edb))
* **hulls:** oars and thin spars back in the drawings made from the meshes ([#230](https://github.com/mark-brannan/nav-wright/issues/230)) ([bc52d90](https://github.com/mark-brannan/nav-wright/commit/bc52d9061689e67d72ca3df6de6638f568e80af6))
* **placement:** the gear light stands astern, 2 to 6 m off, as Annex I 4 says ([#227](https://github.com/mark-brannan/nav-wright/issues/227)) ([07a9e10](https://github.com/mark-brannan/nav-wright/commit/07a9e10580a576606dfd913864c74327c6ec2c6f))

## [0.1.13](https://github.com/mark-brannan/nav-wright/compare/v0.1.12...v0.1.13) (2026-12-26)


### ⚠ BREAKING CHANGES

* name the 3D surface a model view, not Benchy ([#196](https://github.com/mark-brannan/nav-wright/issues/196))

### Added

* **3d:** an opt-in sea and horizon for BearingModelView ([#115](https://github.com/mark-brannan/nav-wright/issues/115)) ([#206](https://github.com/mark-brannan/nav-wright/issues/206)) ([dcd6cd5](https://github.com/mark-brannan/nav-wright/commit/dcd6cd56306d57a3d161489da850554a3de3638d))
* **3d:** exposure and bloom on the 3D bearing view ([#118](https://github.com/mark-brannan/nav-wright/issues/118) B2) ([#207](https://github.com/mark-brannan/nav-wright/issues/207)) ([6df3b8f](https://github.com/mark-brannan/nav-wright/commit/6df3b8f7e9954fa558615a2042c76ba376e33bbe))
* **3d:** glare that grows as she closes, by 1/d² ([#118](https://github.com/mark-brannan/nav-wright/issues/118) B4) ([#208](https://github.com/mark-brannan/nav-wright/issues/208)) ([d9c43db](https://github.com/mark-brannan/nav-wright/commit/d9c43db0bf662c994f2906890c3a68d82efec683))
* **3d:** her own lights on her hull, and the moon on and off ([#118](https://github.com/mark-brannan/nav-wright/issues/118) B7) ([#211](https://github.com/mark-brannan/nav-wright/issues/211)) ([74c942e](https://github.com/mark-brannan/nav-wright/commit/74c942ecd13c806b00f8e15d36187deaf13b3ef1))
* **3d:** one visibility value drives dropout and haze, white looms ([#118](https://github.com/mark-brannan/nav-wright/issues/118) B3) ([#209](https://github.com/mark-brannan/nav-wright/issues/209)) ([ee95b70](https://github.com/mark-brannan/nav-wright/commit/ee95b7027532df8ea2a8baefd0ec0be61da18e26))
* **3d:** water reflection with chop, streak and the red/green blend ([#118](https://github.com/mark-brannan/nav-wright/issues/118) B6) ([#210](https://github.com/mark-brannan/nav-wright/issues/210)) ([c27b690](https://github.com/mark-brannan/nav-wright/commit/c27b690441cd77d77a46693f8e4c19fcc9f6f248))
* **bearing:** day palette, a 2D sea colour, unlawful-display presets ([#198](https://github.com/mark-brannan/nav-wright/issues/198)) ([e16b8ed](https://github.com/mark-brannan/nav-wright/commit/e16b8ed4e7893a5ecc85b603f9fa681c2426312f))
* **hulls:** dragon boat, longship, trireme and tessarakonteres for oars by length ([#180](https://github.com/mark-brannan/nav-wright/issues/180)) ([7ba97f5](https://github.com/mark-brannan/nav-wright/commit/7ba97f583d520c2455cbf8d5f1eb8ae260c8b64b))
* **model-view:** flashing lights hold steady under prefers-reduced-motion ([#197](https://github.com/mark-brannan/nav-wright/issues/197)) ([44782ce](https://github.com/mark-brannan/nav-wright/commit/44782ced3b494f01893635cb66aa10e517ba4dd7)), refs [#47](https://github.com/mark-brannan/nav-wright/issues/47)
* **models:** project each shipped mesh to profile and plan SVGs ([#181](https://github.com/mark-brannan/nav-wright/issues/181)) ([e7d7875](https://github.com/mark-brannan/nav-wright/commit/e7d7875f0eb5abf256695f7a02c09e28f645713d))
* **placement:** measure light heights from the deck beneath each light ([#205](https://github.com/mark-brannan/nav-wright/issues/205)) ([417885c](https://github.com/mark-brannan/nav-wright/commit/417885ca34bd6f75b786a9a684ca2edd2e062e9c))
* **profile:** daytime lights behind a switch, hidden or unlit ([#204](https://github.com/mark-brannan/nav-wright/issues/204)) ([5196d51](https://github.com/mark-brannan/nav-wright/commit/5196d513c939c7d63eea4639e13573c387352b33))
* **styles:** the projected mesh hull style ([#45](https://github.com/mark-brannan/nav-wright/issues/45)) ([#212](https://github.com/mark-brannan/nav-wright/issues/212)) ([9bb0a3b](https://github.com/mark-brannan/nav-wright/commit/9bb0a3bde8448446b750c140b37eb05e97d8d198))
* **tow:** a bearing view over a tow and her tug ([#222](https://github.com/mark-brannan/nav-wright/issues/222)) ([4e857bd](https://github.com/mark-brannan/nav-wright/commit/4e857bd8663d2d7d5693d0bce38e7419e3bc84a6))
* **view-frame:** honest scale, the 3D frame sized by length band (searoom[#174](https://github.com/mark-brannan/nav-wright/issues/174)) ([#183](https://github.com/mark-brannan/nav-wright/issues/183)) ([8fb7533](https://github.com/mark-brannan/nav-wright/commit/8fb7533623bbfad184f6aaa369d04bd150ce2d77))


### Fixed

* **placement:** draw every towing light a display counts ([#213](https://github.com/mark-brannan/nav-wright/issues/213)) ([02d89cb](https://github.com/mark-brannan/nav-wright/commit/02d89cbfc188576945b7284649e953447cd07863))
* **plan:** by day, a readable rose and a legend clear of the θ readout ([#220](https://github.com/mark-brannan/nav-wright/issues/220)) ([2e6b157](https://github.com/mark-brannan/nav-wright/commit/2e6b1576d63eacf86d22d19f50a05a275d3e07a5))


### Changed

* name the 3D surface a model view, not Benchy ([#196](https://github.com/mark-brannan/nav-wright/issues/196)) ([43a57d6](https://github.com/mark-brannan/nav-wright/commit/43a57d6000486f3ab7df71e856a222932f35c960))

## [0.1.12](https://github.com/mark-brannan/nav-wright/compare/v0.1.11...v0.1.12) (2026-12-10)


### Added

* **bearing-model:** flash timing and single lantern on the 3D view ([#153](https://github.com/mark-brannan/nav-wright/issues/153)) ([1afca17](https://github.com/mark-brannan/nav-wright/commit/1afca17a3d796a0b55c2db6e955e5005486fd509))
* **plan-view:** the arcs view as a chart inset (searoom[#100](https://github.com/mark-brannan/nav-wright/issues/100)) ([#182](https://github.com/mark-brannan/nav-wright/issues/182)) ([8f4e2fb](https://github.com/mark-brannan/nav-wright/commit/8f4e2fbaf1bc907b05b2745e4f139d2489dde6e2))
* **render:** fail a scene whose 3D canvas is missing or unlit ([#179](https://github.com/mark-brannan/nav-wright/issues/179)) ([6260f2e](https://github.com/mark-brannan/nav-wright/commit/6260f2e4bc5ebdb1ec94b1410a4acb6a30c33115))

## [0.1.11](https://github.com/mark-brannan/nav-wright/compare/v0.1.10...v0.1.11) (2026-11-17)


### Added

* **bearing-model:** Annex I §10 vertical sectors tied to tilt, and a heel slider ([#168](https://github.com/mark-brannan/nav-wright/issues/168)) ([26a89cb](https://github.com/mark-brannan/nav-wright/commit/26a89cb6a7994816366c44a54080ac05eeb73a4b)), closes [#118](https://github.com/mark-brannan/nav-wright/issues/118)
* **bearing-model:** Annex I §5 filament bleed on a combined lantern ([#169](https://github.com/mark-brannan/nav-wright/issues/169)) ([f346e61](https://github.com/mark-brannan/nav-wright/commit/f346e618125e1bea897a55db8a5de93b354fb287)), closes [#118](https://github.com/mark-brannan/nav-wright/issues/118)
* **bearing-model:** defect knobs for a misaligned screen, salted lens and tired bulb ([#170](https://github.com/mark-brannan/nav-wright/issues/170)) ([ed814d3](https://github.com/mark-brannan/nav-wright/commit/ed814d3e192aa9975cbe071f82efac25181c1bcc))
* **bearing-model:** glow, falloff, rangeGlow, visibility K and haze on the 3D view ([#154](https://github.com/mark-brannan/nav-wright/issues/154)) ([cf7ee7f](https://github.com/mark-brannan/nav-wright/commit/cf7ee7fb4a3530ba8421a882849bce8586cbaf4b))
* **bearing-view:** soften sector edges per Annex I §9(a); AA check of the light colours ([#164](https://github.com/mark-brannan/nav-wright/issues/164)) ([170ecee](https://github.com/mark-brannan/nav-wright/commit/170eceec8871e77ec06262f7e45a3b7a0c5d54ff))
* **placement:** Annex I heights for every light group ([#162](https://github.com/mark-brannan/nav-wright/issues/162)) ([3f88c63](https://github.com/mark-brannan/nav-wright/commit/3f88c63271635c263ac2d30f5e26c706eb5611bc))
* **scene:** situationToScene reads a colregs situation record as SceneView props ([#163](https://github.com/mark-brannan/nav-wright/issues/163)) ([bb4b57f](https://github.com/mark-brannan/nav-wright/commit/bb4b57fcddd4aa8b6500f4ac479edc6eea23f999))

## [0.1.10](https://github.com/mark-brannan/nav-wright/compare/v0.1.9...v0.1.10) (2026-10-17)


### Added

* **models:** export tracedVessels, the manifest of traced vessels and their meshes ([#140](https://github.com/mark-brannan/nav-wright/issues/140)) ([24d0b73](https://github.com/mark-brannan/nav-wright/commit/24d0b7394097a305d006aa09b447b020d3c31af9))
* **models:** loft the traced sailing vessels into 3D, and a vessels page to show them ([#137](https://github.com/mark-brannan/nav-wright/issues/137)) ([3e82e73](https://github.com/mark-brannan/nav-wright/commit/3e82e73ef1186351edbc2a3d314d050726f64cf3))
* **models:** the mesh catalog, one record per shipped mesh ([#147](https://github.com/mark-brannan/nav-wright/issues/147)) ([#151](https://github.com/mark-brannan/nav-wright/issues/151)) ([ebd336d](https://github.com/mark-brannan/nav-wright/commit/ebd336d5fee68a36005dd6155d38ce68dc87de09))

## [0.1.9](https://github.com/mark-brannan/nav-wright/compare/v0.1.8...v0.1.9) (2026-10-17)


### Added

* **goldens:** commit the render command's scene PNGs, scored by golden-diff ([#130](https://github.com/mark-brannan/nav-wright/issues/130)) ([#136](https://github.com/mark-brannan/nav-wright/issues/136)) ([06f1d2e](https://github.com/mark-brannan/nav-wright/commit/06f1d2e4142e65e5a5250019f2002800c2b9bfc0))
* **playground:** a checked-in list of named scenes as playground URLs ([#134](https://github.com/mark-brannan/nav-wright/issues/134)) ([91dab64](https://github.com/mark-brannan/nav-wright/commit/91dab6474a6837f295e662dd8a65188024324fb3))
* **playground:** copy the current look as BearingModelView / BearingView props ([#124](https://github.com/mark-brannan/nav-wright/issues/124)) ([#133](https://github.com/mark-brannan/nav-wright/issues/133)) ([0b511c4](https://github.com/mark-brannan/nav-wright/commit/0b511c4a8bffee01b0d7e2c8b7d1880fb6a11f88))
* **playground:** every control saved in the URL and restored on load ([#123](https://github.com/mark-brannan/nav-wright/issues/123)) ([#131](https://github.com/mark-brannan/nav-wright/issues/131)) ([385daa2](https://github.com/mark-brannan/nav-wright/commit/385daa288aecd5bc35326733fbe8aaf2da06731a))
* **render:** npm run render, scene list to PNGs and a contact sheet ([#128](https://github.com/mark-brannan/nav-wright/issues/128)) ([#135](https://github.com/mark-brannan/nav-wright/issues/135)) ([ca4d611](https://github.com/mark-brannan/nav-wright/commit/ca4d61188368e32b76b57655dbe2f99bf8738787))

## [0.1.8](https://github.com/mark-brannan/nav-wright/compare/v0.1.7...v0.1.8) (2026-10-17)


### Added

* **bearing:** sector-edge profile, range dropout and yaw on the 3D bearing view ([#118](https://github.com/mark-brannan/nav-wright/issues/118)) ([#121](https://github.com/mark-brannan/nav-wright/issues/121)) ([36cf77e](https://github.com/mark-brannan/nav-wright/commit/36cf77e073907289c3b6a6918a876933b4cee0de))
* **bearing:** tilt below the waterline, sea in 3D, 3D bearing view primary in the playground ([#116](https://github.com/mark-brannan/nav-wright/issues/116)) ([32ebbf9](https://github.com/mark-brannan/nav-wright/commit/32ebbf91d4af250921e6ec2a9e478a1881ab6096))
* **lights:** Annex I section 7 chromaticity for light colours, shared with the 3D view ([#47](https://github.com/mark-brannan/nav-wright/issues/47)) ([#110](https://github.com/mark-brannan/nav-wright/issues/110)) ([2f8faac](https://github.com/mark-brannan/nav-wright/commit/2f8faac30e8f19f6a00492f563f5ac2d2d5cbc9a))
* **playground:** 3D model as the primary view, and a silhouette with three variants ([#120](https://github.com/mark-brannan/nav-wright/issues/120)) ([ed45089](https://github.com/mark-brannan/nav-wright/commit/ed450891a0f4568be4e24d440647d8df1b3a4a57))

## [0.1.7](https://github.com/mark-brannan/nav-wright/compare/v0.1.6...v0.1.7) (2026-10-16)


### Added

* **hulls:** dive-support, wing-in-ground and restricted-ability hulls ([#54](https://github.com/mark-brannan/nav-wright/issues/54)) ([#109](https://github.com/mark-brannan/nav-wright/issues/109)) ([009d451](https://github.com/mark-brannan/nav-wright/commit/009d451c3f4a1c0d1c8e04fbaa43e00f17321a93))
* **hulls:** mine-clearance, fishing-with-gear-out and aground hulls ([#54](https://github.com/mark-brannan/nav-wright/issues/54)) ([#108](https://github.com/mark-brannan/nav-wright/issues/108)) ([9933778](https://github.com/mark-brannan/nav-wright/commit/9933778c1cd62b60f01f4390556ad05b9ec764d1))
* **scene:** optional narrow-channel / traffic-lane backdrop from env keys ([#49](https://github.com/mark-brannan/nav-wright/issues/49)) ([#113](https://github.com/mark-brannan/nav-wright/issues/113)) ([af249bc](https://github.com/mark-brannan/nav-wright/commit/af249bc95afcc026b5f85b11d26fc9f4341704dc))
* **shapes:** day shapes and a day time prop on profile and plan ([#52](https://github.com/mark-brannan/nav-wright/issues/52)) ([#111](https://github.com/mark-brannan/nav-wright/issues/111)) ([1c84534](https://github.com/mark-brannan/nav-wright/commit/1c84534a55a1f73088275b20454fefef7db5b4c1))
* **styles:** hull styles as roster variants, and a gallery of every hull in every style ([#54](https://github.com/mark-brannan/nav-wright/issues/54)) ([#106](https://github.com/mark-brannan/nav-wright/issues/106)) ([747326c](https://github.com/mark-brannan/nav-wright/commit/747326c610dbb28eb50237209d701cef8cd1faf7))
* **tow:** tow and pushed-group scenes, pusher and partly-submerged hulls ([#51](https://github.com/mark-brannan/nav-wright/issues/51)) ([#112](https://github.com/mark-brannan/nav-wright/issues/112)) ([c5b75de](https://github.com/mark-brannan/nav-wright/commit/c5b75de65f28ec1bd95d85c59c86f445f2764618))

## [0.1.6](https://github.com/mark-brannan/nav-wright/compare/v0.1.5...v0.1.6) (2026-10-16)


### Added

* **lights:** opt-in single lantern, range-scaled glow and declared flash rate ([#47](https://github.com/mark-brannan/nav-wright/issues/47)) ([#100](https://github.com/mark-brannan/nav-wright/issues/100)) ([3165450](https://github.com/mark-brannan/nav-wright/commit/3165450ae586b1ab7722455a086e0537e803b0cf))
* **models:** five Kenney Pirate Kit ships, two for squareRigger ([#44](https://github.com/mark-brannan/nav-wright/issues/44)) ([#104](https://github.com/mark-brannan/nav-wright/issues/104)) ([b72feb7](https://github.com/mark-brannan/nav-wright/commit/b72feb709442066e03ebe22467b849fd619b90b6))

## [0.1.5](https://github.com/mark-brannan/nav-wright/compare/v0.1.4...v0.1.5) (2026-10-16)


### ⚠ BREAKING CHANGES

* **benchy:** BearingView hullHint takes a number, not a boolean.
* **bearing:** BearingView hullHint takes a number, not a boolean.

### Added

* **bearing:** hull hint strength and sky brightness ([#83](https://github.com/mark-brannan/nav-wright/issues/83)) ([5db995d](https://github.com/mark-brannan/nav-wright/commit/5db995de96d5099e5c498ef5ab368ec15dddddaa))
* **benchy:** BearingModelView, the bearing view and the 3D model in one (alt to [#87](https://github.com/mark-brannan/nav-wright/issues/87)) ([#88](https://github.com/mark-brannan/nav-wright/issues/88)) ([ecf02f8](https://github.com/mark-brannan/nav-wright/commit/ecf02f844c6c6bd5fcf4fc37ec49162c3d1d8dd6))
* **dev:** a playground page so nav-wright features are viewable in nav-wright ([#89](https://github.com/mark-brannan/nav-wright/issues/89)) ([18da19e](https://github.com/mark-brannan/nav-wright/commit/18da19e1fcdfbee9050f8e37cd1dd646edfef365))
* **dev:** host the playground on GitHub Pages ([#90](https://github.com/mark-brannan/nav-wright/issues/90)) ([0bc0639](https://github.com/mark-brannan/nav-wright/commit/0bc0639d8933ef0a00c19f7270cba00bd8ac9d16))
* **models:** a lofted 3D mesh for every hull, from its own drawings ([#82](https://github.com/mark-brannan/nav-wright/issues/82)) ([f0e7cde](https://github.com/mark-brannan/nav-wright/commit/f0e7cdec36ed7d7dc46479209b1abd87fa4cc69a))
* **models:** Kenney Watercraft Kit meshes for ten hulls ([#44](https://github.com/mark-brannan/nav-wright/issues/44)) ([#86](https://github.com/mark-brannan/nav-wright/issues/86)) ([039c6d1](https://github.com/mark-brannan/nav-wright/commit/039c6d1ded5778f2e2c5a34e487a9e6fa7d66ad1))
* **models:** three loft variants per hull ([#44](https://github.com/mark-brannan/nav-wright/issues/44)) ([#99](https://github.com/mark-brannan/nav-wright/issues/99)) ([6bb0188](https://github.com/mark-brannan/nav-wright/commit/6bb0188b82165130db337c9c438d19d3f66138c1))
* **placement:** place lights from Annex I geometry.json ([#98](https://github.com/mark-brannan/nav-wright/issues/98)) ([63f9c90](https://github.com/mark-brannan/nav-wright/commit/63f9c90b23dd10bfe20e435d902d678350b1a93c))
* **scene:** bearingTheta derives BearingView θ from the pair geometry ([#49](https://github.com/mark-brannan/nav-wright/issues/49) part 2) ([#102](https://github.com/mark-brannan/nav-wright/issues/102)) ([2546304](https://github.com/mark-brannan/nav-wright/commit/25463041d799900091def7a74ac21ba41a1578da))
* **scene:** course-and-speed vectors and a CPA marker in SceneView ([#49](https://github.com/mark-brannan/nav-wright/issues/49) part 3) ([#103](https://github.com/mark-brannan/nav-wright/issues/103)) ([e1f72f5](https://github.com/mark-brannan/nav-wright/commit/e1f72f546b62b82063dc6c186a94cef707f491dc))
* **scene:** two-vessel SceneView ([#49](https://github.com/mark-brannan/nav-wright/issues/49) part 1) ([#101](https://github.com/mark-brannan/nav-wright/issues/101)) ([c112c02](https://github.com/mark-brannan/nav-wright/commit/c112c0220fb6e10638f0f9d6b80a03b74e56affd))


### Fixed

* **benchy:** light cores over a partly faded hull ([#91](https://github.com/mark-brannan/nav-wright/issues/91)) ([1bb1140](https://github.com/mark-brannan/nav-wright/commit/1bb114002c1167cd70bf80409b03b7b7860e32cf))
* **ci:** hold publish on npm 11, not latest ([#80](https://github.com/mark-brannan/nav-wright/issues/80)) ([13b0b3b](https://github.com/mark-brannan/nav-wright/commit/13b0b3bacdbe73d637e5256489b5a1b4123a7af5))
* **placement:** read DisplayLight.source_entry, not the deprecated sourceEntry ([#71](https://github.com/mark-brannan/nav-wright/issues/71)) ([6f46aa0](https://github.com/mark-brannan/nav-wright/commit/6f46aa0154546d10ddbea6ef28c4809f4652afe0)), closes [#60](https://github.com/mark-brannan/nav-wright/issues/60)

## [0.1.4](https://github.com/mark-brannan/nav-wright/compare/v0.1.3...v0.1.4) (2026-10-11)


### Added

* **bearing:** opt-in night seascape with a range-faded, foreshortening hull hint ([#73](https://github.com/mark-brannan/nav-wright/issues/73)) ([b370a6c](https://github.com/mark-brannan/nav-wright/commit/b370a6cea137325ffc3f9accfbadc3c0be6cb58e)), closes [#48](https://github.com/mark-brannan/nav-wright/issues/48)
* export the station-profile API and scene-to-profile pipeline ([#53](https://github.com/mark-brannan/nav-wright/issues/53)) ([9fc68ad](https://github.com/mark-brannan/nav-wright/commit/9fc68ad8c2f2d4f4a8f97a99116b46812e12c691))


### Fixed

* **benchy:** fit the hull mesh to the spec's bow-to-stern span ([#72](https://github.com/mark-brannan/nav-wright/issues/72)) ([2bd1064](https://github.com/mark-brannan/nav-wright/commit/2bd10645093f186ffbe53228a9f28d975a28891b)), closes [#39](https://github.com/mark-brannan/nav-wright/issues/39)
* put the trawler and tug's after masthead above the forward one ([#43](https://github.com/mark-brannan/nav-wright/issues/43)) ([a3c760f](https://github.com/mark-brannan/nav-wright/commit/a3c760f99b8a4aa5f5975e36962969b3b60cf9bb))
* take colregs-engine from npm (^0.1.7) so publish stops failing EALLOWGIT ([#74](https://github.com/mark-brannan/nav-wright/issues/74)) ([2795f22](https://github.com/mark-brannan/nav-wright/commit/2795f22bf27b90a130bc10c478eb8605250c58ad)), closes [#56](https://github.com/mark-brannan/nav-wright/issues/56)
* tighten MAST_BAND to 0.95 so a deckhouse isn't read as the mast ([#46](https://github.com/mark-brannan/nav-wright/issues/46)) ([812a404](https://github.com/mark-brannan/nav-wright/commit/812a404ff3f2151432dd2a37b07137b109e27cd2)), closes [#36](https://github.com/mark-brannan/nav-wright/issues/36)

## [0.1.3](https://github.com/mark-brannan/nav-wright/compare/v0.1.2...v0.1.3) (2026-09-17)


### Added

* expand the hull roster from 9 to 18 base drawings ([#37](https://github.com/mark-brannan/nav-wright/issues/37)) ([4c0ef54](https://github.com/mark-brannan/nav-wright/commit/4c0ef549432d5f634f77f442beafd000a50e55cc))

## [0.1.2](https://github.com/mark-brannan/nav-wright/compare/v0.1.1...v0.1.2) (2026-09-12)


### Added

* add the 3D Benchy view as a nav-wright/benchy subpath export ([#30](https://github.com/mark-brannan/nav-wright/issues/30)) ([f20771b](https://github.com/mark-brannan/nav-wright/commit/f20771b69dd09b8bc53424da287279294140d800))
