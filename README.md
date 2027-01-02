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

Use the Jarvis Tower district card in the living atlas, or the **Level 32 dispatch** button in your 3D office, to assign a turf run, launch a route, or spend $25 to clear heat. Follow the gold circle in isometric Play. In 3D, use E or F at the marked entrance. Standard deliveries earn 10 influence per stop. Fixer, District Lead and City Boss unlock at 20, 55 and 100 influence. The Courier Van adds 25% to standard dispatch and courier payouts.

Press **B** to dismount and **E** beside a walker to see their mood, closest contact and latest memory. The five residents and 8–24 local pedestrians follow sidewalk routes, talk, step aside for horns and flee nearby vehicle thefts. The shared clock switches street lights, lit windows and headlights on at 18:30 and off at 06:00.

Use E or F near a street vehicle. Taking an occupied ride attracts patrols. Space sounds the horn and brakes in 3D. Mute controls the synthesized audio in both modes. On a compatible immersive WebXR browser, **Enter VR** starts a session with thumbstick movement, trigger interaction and grip braking.

Both pages use the same browser save, `jtc_world_state_v1`, when served from one origin. The first load adds balances from the two earlier saves and imports citizen history and courier records. **Reset city** clears both modes and the earlier saves. Browsers can isolate storage between local files. For shared progress use the same site or serve the repository locally over HTTP.

The standalone atlas embeds the world module. Keep its citizen and world logic in sync with `after-hours/world.js` when editing.


## Street life and operations

The five residents stay active. Local walkers number 8 from 23:00 to 05:30, 24 from 07:30 to 09:30 and 17:00 to 20:00, and 16 otherwise. Look for evening conversations near Jarvis Tower and Innovation Docks between 18:30 and 22:00.

In the Jarvis Tower lobby, take the lift to Level 32. Walk up to the glass desk and press **E**, or use **Level 32 dispatch**. The city table shows turf control from low (short amber towers) to high (tall green towers). The trophy display shows your current rank.

| Operation | Unlock | Objective | Completion reward |
| --- | --- | --- | --- |
| Heat-Free Ghost Run | Fixer · 20 | Visit Dev District, AI Labs and Innovation Docks in order. Keep heat at zero and stay at or below 33 km/h near checkpoints. | $150 and 15 influence, plus $30 for finishing on a Metro Bike |
| Multi-Drop Supply Chain | District Lead · 55 | Collect crates at Innovation Docks and Green Grid, then deliver to AI Labs within 90 real seconds. The timer continues through menus and reloads. | $250 and 20 influence, plus 25% for finishing in a Courier Van |
| Citywide Summit Sweep | City Boss · 100 | Follow all five markers in order with one or two stars. Starting from zero adds one star. | $400, 30 influence and a permanent penthouse badge |

Operations grant rewards only on completion. Use the same browser and origin when switching views. Run `node tests/operations.cjs` from the repository root to verify the shared source and contract rules. After installing the existing 3D development dependencies, run `node tests/crowd.mjs` and `node tests/interiors.mjs` to check crowd limits, evening groups and all lobby layouts.

## North road and the overlook

Start at [Jarvis Harbour](https://jarvistechcity.vercel.app/after-hours/ride.html?place=harbour) for a continuous climb. Hold **W** or the forward arrow. Cross the bridge on the straight avenue. With Kailash Parwat selected, steering assistance follows the north road beyond the bridge while you accelerate. Manual turns override it. Release the throttle and brake on the overlook plateau to clear heat. The atlas records your Hill Station and Kailash Parwat visits and offers direct links to both locations.

When heat is active, pink markers on the street map show the convoy between Innovation Docks and Jarvis Tower. Approach within 18 m to bribe it for $30, close to 6 m and press **E** to intercept for $60 and one extra star, or open a 42 m gap to lose a star. A bribe also removes one star. Convoys and patrols stay out of the sanctuary.

A district at 100% turf control pays $25 at each city midnight. Check Level 32 for the daily rate and cumulative tribute. The two views share discoveries and tribute on the same browser origin.

Run all checks after the usual development install with `node tests/operations.cjs`, `node tests/crowd.mjs`, `node tests/interiors.mjs` `node tests/highlands.mjs` and `node tests/traffic.mjs`.


## Traffic, tuning and saves

Use **Places** to jump to a landmark or route there. The atlas and street view track nine places and 239 ground-floor lobbies. The gold garage markers lead to Tower Garage and Dev Garage.

In 3D, press **E** or **F** within 3.5 m to take a vehicle or step off your current ride. Witnesses within 18 m can raise heat. Hold **Space** while steering a car to drift. A hard impact can stall your engine at 0% integrity. Use Places to reach a garage with the stalled ride, or dismount and find another.

Drive into a bay or press **E** at the door. A $20 repair applies to the individual ride. A $25 respray removes one heat star on exit. Paint, engine tunes ($60 per level, up to three) and drift tires ($45) apply to the vehicle class.

Open **Save / Load** in the atlas header or Level 32 dispatch to manage eight snapshots. Loading replaces the live world across tabs on the same origin. Snapshots preserve progression and vehicle condition. Street positions and traffic are regenerated. Browser storage for local files can vary between pages. For shared offline play, visit the hosted game online once and let the cache finish downloading before disconnecting.

## Phone controls and rendering

Hold **↑** with your left thumb and slide sideways to steer. Drag the street view to look around. Hold **Brake** while turning a car to drift. Use the gold action above the right-hand controls to interact. Opening a menu or leaving the tab releases held inputs.

Add [`?perf=1`](https://jarvistechcity.vercel.app/?perf=1) to see frame rate, smoothed frame time, render pixel ratio and draw calls. Touch devices start at up to 1.5 DPR. After two seconds above 22 ms per frame, the game caps rendering at 1 DPR and rush-hour crowds at 16 ambient walkers plus five residents for the rest of that page session. Reload to retry the higher setting.
