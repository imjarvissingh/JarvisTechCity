# JarvisTechCity

Jarvis Tech City is an interactive simulation of a fictional waterfront metropolis. Explore its five districts, follow road traffic and metro trains, and compare how the city operates at different hours.

## Run locally

Clone the repository and open `index.html` in a browser. Keep `simulation.js` next to it. The simulation runs in the browser without a backend, build step, or API key. Fonts load from Google Fonts when available.

## Explore the simulation

- Pause, change playback speed, or move the timeline to a specific minute. At 1×, two simulated minutes pass every second.
- Enable **Heatwave** to drive up cooling demand. **Extra metro service** shifts some peak trips from roads to the metro and adds a small electrical load.
- Select a district to see its resident count and current power load. Use **Focus on map** to zoom in on its landmark.

Time of day determines commuter demand, solar generation, and cooling load. Dispatch uses local generation first, then battery discharge and grid imports. The battery charges on local surplus. The map uses representative vehicles for the modeled traffic volumes.

While the clock plays, the battery charge carries across midnight. Scrubbing or changing a scenario recalculates the day from the same midnight charge so that conditions can be compared at a fixed time.

District names and geometry are in `index.html`. Population, jobs, and operating assumptions are in `simulation.js`.
