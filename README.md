# JarvisTechCity

Jarvis Tech City is an interactive simulation of a fictional waterfront metropolis. Explore its five districts, follow road traffic and metro trains, and compare how the city operates at different hours.

## Run locally

Use Node.js 20 or newer to build the two browser pages.

```sh
npm ci
npm run build
python3 -m http.server 3000 --directory dist
```

Open `http://localhost:3000`. The map and game run in the browser without a backend or API key. The ride needs WebGL 2. Vercel builds the same static output on each Git deployment.

## Play After Hours

Choose **Play After Hours** on the atlas for a sunset ride, or **Visit in 3D** on a district to start there at the atlas’s current time. Use **W/S** to accelerate or reverse, **A/D** to steer, and **Space** to brake. Press **V** or select **Camera** to switch between the chase camera and first person. Touch devices have steering and pedal buttons.

Slow down at a marked entrance and press **E**, or tap the entry prompt, to park and enter. Press **B** to park or to mount the bike again when nearby. Use **E** near the parked Harbour Roadster to drive it, and **B** to park it. Use **Places** to search by name, district, or street address. The minimap shows your destination and the locations of parked vehicles.

Every building has a public ground-floor interior. The five districts share a set of interior layouts based on their use. In Jarvis Tower, take the lift from the lobby to your private office on level 32. The gardens and harbour promenade are outdoor destinations.

Open **Jobs** to start one of three courier routes. Follow the marked stops and press **E** or tap the pickup or delivery prompt. Completed runs earn credits and record your best time in the current browser.

## Explore the simulation

- Pause, change playback speed, or move the timeline to a specific minute. At 1×, two simulated minutes pass every second.
- Enable **Heatwave** to drive up cooling demand. **Extra metro service** shifts some peak trips from roads to the metro and adds a small electrical load.
- Select a district to see its resident count and current power load. Use **Focus on map** to zoom in on its landmark.

Time of day determines commuter demand, solar generation, and cooling load. Dispatch uses local generation first, then battery discharge and grid imports. The battery charges on local surplus. The map uses representative vehicles for the modeled traffic volumes.

While the clock plays, the battery charge carries across midnight. Scrubbing or changing a scenario recalculates the day from the same midnight charge so that conditions can be compared at a fixed time.

District names and building geometry are shared by both views through `city-layout.js`. Population, jobs, and operating assumptions are in `simulation.js`.
