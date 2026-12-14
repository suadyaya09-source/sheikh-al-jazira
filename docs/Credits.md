# Authorship and asset credits

Saud Yahya Al-Balawi is the creator of Sheikh Al-Jazira. The Arabic chapters and named characters come from the creator-supplied manuscript. Dialogue is excerpted from that manuscript. English localization, interactions, travel objectives and optional branches are adaptations. The external video informed review only. It is absent from the public game and repository.

## Original production assets

- Human and horse forms, skin weights, textile atlas, costume patterns, animation curves and rigging are generated in `src/actors.js`.
- The camp, village, flags, ruins, furniture, farm, market and workshop are authored in `settlement.js`, `settlementTextiles.js` and `workyards.js`.
- `art/generate.py` uses Blender and NumPy to author `wadi.glb`, `sand.png` and `wind.png`. The six mesh variations, sand colors and tangent normals use seeded procedural geometry and noise.
- The palm seal, HUD and map are original SVG and HTML/CSS. Weather, fire, shadows and camera effects render in real time. No pre-rendered scene image replaces gameplay.
- Music and sound effects are synthesized locally with Web Audio. No sampled tracks or recorded voices are included. All speech is subtitled.

The project includes no third-party game characters, commercial game assets, copied soundtracks, paid model endpoints or remote fonts. Publishing the source does not grant a separate open-source license to the creator’s story, original game assets or code. No new license for those works was chosen on the creator’s behalf.

## Redistributed components

| Component | Source | Terms included with build |
| --- | --- | --- |
| Three.js 0.180.0 and GLTFLoader | [Three.js](https://github.com/mrdoob/three.js) | [MIT](../public/licenses/Three.txt) |
| Rapier 3D compatibility package 0.19.3 | [Rapier JS](https://github.com/dimforge/rapier.js) | [Apache 2.0](../public/licenses/Apache-2.0.txt) |
| Amiri | [Amiri Project](https://github.com/aliftype/amiri) | [SIL OFL 1.1](../public/licenses/Amiri.txt) |
| Noto Sans Arabic | [Noto](https://github.com/notofonts/arabic) | [SIL OFL 1.1](../public/licenses/Noto.txt) |
| Cinzel | [Cinzel](https://github.com/NDISCOVER/Cinzel) | [SIL OFL 1.1](../public/licenses/Cinzel.txt) |

Font files are supplied by the corresponding Fontsource packages listed in `package-lock.json`. Vite and Playwright are development dependencies. Blender and FFmpeg were used during authoring or verification and their executables are excluded from the archive.
