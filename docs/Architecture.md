# Architecture and engineering notes

## Runtime

The application is a Vite-built JavaScript ES module graph. Three.js and WebGL2 were selected for compatibility with the tested Intel Direct3D 11 path, direct GLSL control, geometry instancing, skinned meshes and compact static distribution. Babylon.js was considered for its integrated systems. This implementation already had tested independent rendering and physics components, so replacing the renderer would require a second shader and regression pass. WebGPU and a second rendering backend were outside this build. No Babylon.js or WebGPU performance comparison was run.

`main.js` owns the state transitions between menu, cinematic, council, exploration, paused screens and training. One animation frame consumes elapsed wall time, capped at 140 milliseconds to avoid large jumps after tab suspension. The simulation advances at 60 Hz. A long stall may slow time. `world.js` turns entity states into poses and camera targets. UI state lives separately in `ui.js` and `style.css`. Pointer lock is requested from a click. Dragging also rotates the camera. Audio starts after user interaction.

## Space and motion

World positions use meters, positive Y up and positive Z at zero yaw. The character follows a gravity-driven kinematic capsule with a distinct crouched and mounted volume. The Rapier world uses a 401-by-401 height sample grid and oriented cuboids built from the settlement layout. Gravity is 9.81 m/s². Step-up is limited to 0.31 m, ground snap to 0.28 m and automatic climb to 0.72 radians. CCD is enabled on moveable jars. The camera sweeps a 0.17 m ball against world geometry and ignores the player's own collider.

`sim-navigation.js` indexes static obstacles spatially, tries direct swept clearance, searches a bounded A* grid when needed and simplifies paths. `sim-combat.js` tests a timed swept arc including vertical and distance limits, orientation, line of sight and a single contact per animation. The opponent selects attacks, guard and recovery. The controller, animation and effects exchange events. Perception and contact are game abstractions.

## Rendering and animation

`land.js` generates terrain tiles, paths, foliage and clustered static meshes. It selects near and distant palm geometry, uses coarse skyline forms and removes distant detail. It keeps the finite regional data resident. `sky.js` drives directional and hemisphere light, a procedural cloud field, moonlight, time, fog, sparks, smoke, wind and precipitation. `lens.js` uses depth and half-float color when supported. Film and title shots use depth blur at High or better. Cinematic also processes the gameplay image. `trails.js` recycles tracks and dust puffs.

`actors.js` generates variable-profile surfaces, binds skin weights, shares bones across two mesh resolutions and blends authored poses. Distances drive stride phase. IK adjusts limb placement with terrain samples. A horse and rider share the same phase. Settlement meshes are batched by material and area. Ocean-scale water, full cloth physics, cascaded shadow maps and streamed continental terrain remain outside this slice.

## Chapters and recovery

`story.js` holds names, world targets, orders, consequences and chapter definitions. `valley.js` adds the third chapter's transitions. A new chapter must supply its own lines, active objectives, entry conditions and transitions, then extend the history validator, menu and browser coverage. Content is data-led with explicit game logic for outcomes. `store.js` validates version, resources, pose, order history and stage before accepting a save. Each browser slot has a previous-good copy and a corruption checksum. Version-one saves receive defaults when compatible. The checksum detects accidental corruption. It provides no protection against local editing.

## Deployment and security

Static files resolve relative to the entry page. `tests/check-build.js` checks required files, font counts, subdirectory paths, license notices and common private-key patterns. GitHub Actions grants read access at build time and Pages plus OIDC permissions only to the deploy job. No API keys, external model calls, server database, account login, eval of player text or executable save data are present. Typed commands go through allowlisted intents. Imported saves are capped at 16 KiB and validated before storage. The optional `?metrics` query enables a read-only snapshot function for browser QA. The user’s manuscript, video and local deployment credentials are excluded. No formal penetration test or independent security certification was performed.
