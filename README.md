# JarvisTechCity

Jarvis Tech City is an isometric waterfront atlas with five simulated citizens and a street sandbox. Open `index.html` directly in a browser or visit the Vercel site. The atlas and isometric sandbox run in that one file. There is no build step, service, external script, API key, or AI runtime.

## Atlas

Select a citizen on the map or in the directory to see their current destination, energy, focus, social needs, closest relationship, and five recent memories. Citizens decide where to go based on their needs, work, time of day, and friends. When they meet, they recall earlier encounters. Use **Pause**, **1×** or **3×**, or switch between light and Night Mode.

Drag to pan. Use the zoom buttons or **Focus on map** to center a citizen or district.

## Play

Choose **Play** to take to the streets. Use **WASD** or the arrows to move, **Shift** to sprint, **E** or **F** to enter or exit a nearby vehicle, and **Space** to dash on foot or honk while driving. Touch controls are available. Visit each district and start a side gig near its marker. Driving through a checkpoint too fast, taking an occupied vehicle, or hitting a pedestrian can attract a patrol.

The speed toggle affects the citizen simulation and city clock. Driving, patrol timers, and gig timers run at the same rate at either setting. **Pause** freezes both simulations while the map controls remain available.

The browser saves citizens, relationships, memories, credits, and visit stamps locally. Each browser and site origin has its own save. **Reset city** clears those records after confirmation.

## After Hours 3D

Choose **After Hours 3D** for the street-level game. Its [city atlas](after-hours/index.html) shows the original traffic and power simulation. The 3D streets, bike, roadster, building interiors, and courier missions run from the included static assets. The ride requires WebGL 2.

Vercel serves both versions as static files. The checked-in 3D bundle also works without installing packages or running a build. To change the 3D game and regenerate its bundle, run `npm ci` and then `npm run build` from `after-hours/source`. This optional developer command uses the pinned Three.js and esbuild versions.
