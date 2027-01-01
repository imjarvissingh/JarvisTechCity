# JarvisTechCity

The [live city](https://jarvistechcity.vercel.app/) opens on a Metro Bike. Use **Living atlas** to switch to the [isometric overview](https://jarvistechcity.vercel.app/?view=atlas). Opening `index.html` directly also starts in the atlas. The atlas and isometric sandbox run in that one file. There is no build step, service, external script, API key, or AI runtime.

## Atlas

Select a citizen on the map or in the directory to see their current destination, energy, focus, social needs, closest relationship, and five recent memories. Citizens decide where to go based on their needs, work, time of day, and friends. When they meet, they recall earlier encounters. Use **Pause**, **1×** or **3×**, or switch between light and Night Mode.

Drag to pan. Use the zoom buttons or **Focus on map** to center a citizen or district.

## Play

Choose **Play** to take to the streets. Use **WASD** or the arrows to move, **Shift** to sprint, **E** or **F** to enter or exit a nearby vehicle, and **Space** to dash on foot or honk while driving. Touch controls are available. Visit each district and start a side gig near its marker. Driving through a checkpoint too fast, taking an occupied vehicle, or hitting a pedestrian can attract a patrol.

The speed toggle affects the citizen simulation and city clock. Driving, patrol timers, and gig timers run at the same rate at either setting. **Pause** freezes both simulations while the map controls remain available.

The browser saves citizens, relationships, memories, credits, and visit stamps locally. Each browser and site origin has its own save. **Reset city** clears those records after confirmation.

## After Hours 3D

Choose **Enter 3D City** for the street-level game. Its [city atlas](after-hours/index.html) shows the original traffic and power simulation. The 3D streets, bike, roadster, building interiors, and courier missions run from the included static assets. The ride requires WebGL 2.

Vercel serves both versions as static files. The checked-in 3D bundle also works without installing packages or running a build. To change the 3D game and regenerate its bundle, run `npm ci` and then `npm run build` from `after-hours/source`. This optional developer command uses the pinned Three.js and esbuild versions.

## Shared world and Level 32

Use the Jarvis Tower district card in the living atlas, or the **Level 32 dispatch** button in your 3D office, to assign a turf run, launch a route, or spend $25 to clear heat. Follow the gold circle in isometric Play. In 3D, use E or F at the marked entrance. Deliveries earn 10 influence per stop. Fixer, District Lead and City Boss unlock at 20, 55 and 100 influence. The Courier Van adds 25% to dispatch and courier payouts.

Press **B** to dismount and **E** beside a walker to see their mood, closest contact and latest memory. The five residents and twenty local pedestrians follow sidewalk routes, talk, step aside for horns and flee nearby vehicle thefts. The shared clock switches street lights, lit windows and headlights on at 18:30 and off at 06:00.

Use E or F near a street vehicle. Taking an occupied ride attracts patrols. Space sounds the horn and brakes in 3D. Mute controls the synthesized audio in both modes. On a compatible immersive WebXR browser, **Enter VR** starts a session with thumbstick movement, trigger interaction and grip braking.

Both pages use the same browser save, `jtc_world_state_v1`, when served from one origin. The first load adds balances from the two earlier saves and imports citizen history and courier records. **Reset city** clears both modes and the earlier saves. Browsers can isolate storage between local files. For shared progress use the same site or serve the repository locally over HTTP.

The standalone atlas embeds the world module. Keep its citizen and world logic in sync with `after-hours/world.js` when editing.
