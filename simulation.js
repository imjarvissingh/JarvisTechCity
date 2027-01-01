// A deterministic daily operating model. One simulated minute per step.
const CityModel = (() => {
  const day = 1440;
  const initialMinute = 1065;
  const storageCapacity = 38; // MWh
  const gridLimit = 29; // MW
  const districts = [
    { residents: 12480, jobs: 16500, base: 2.0, household: 1.1, workplace: 2.8, cooling: 2.4 },
    { residents: 7560, jobs: 12100, base: 5.1, household: .8, workplace: 2.4, cooling: 2.8 },
    { residents: 15360, jobs: 21600, base: 2.5, household: 1.7, workplace: 3.6, cooling: 3.1 },
    { residents: 6820, jobs: 2900, base: 1.3, household: .6, workplace: .8, cooling: 1.1 },
    { residents: 5110, jobs: 6700, base: 1.4, household: .6, workplace: 1.3, cooling: 1.5 }
  ];
  const population = districts.reduce((sum, district) => sum + district.residents, 0);
  const jobs = districts.reduce((sum, district) => sum + district.jobs, 0);
  const pulse = (hour, center, width) => Math.exp(-((hour - center) ** 2) / (2 * width ** 2));

  function sample(minute, heatwave, transit) {
    const hour = (minute % day) / 60;
    const sun = Math.max(0, Math.sin(Math.PI * (hour - 6) / 13));
    const morning = pulse(hour, 8, 1.25);
    const evening = pulse(hour, 17.6, 1.55);
    const work = pulse(hour, 13, 3.5);
    const home = pulse(hour, 20, 2.3) + .6 * pulse(hour, 6.75, 1.5);
    const heat = pulse(hour, 16, 4.15) * (heatwave ? 1.5 : .38);
    const roadTrips = Math.round(280 + 760 * work + (3030 * morning + 3450 * evening) * (transit ? .84 : 1));
    const transitTrips = Math.round(110 + 420 * work + (1620 * morning + 1710 * evening) * (transit ? 1.29 : 1));
    const districtLoads = districts.map(district =>
      district.base + district.household * home + district.workplace * work + district.cooling * heat
    );
    const load = districtLoads.reduce((sum, demand) => sum + demand, 0) + (transit ? .26 : 0);
    return {hour, sun, roadTrips, transitTrips, districtLoads, load, generation: 8.4 + sun * 19,
      delay: Math.max(0, Math.round((roadTrips / 2750 - 1) * 19)), temperature: (heatwave ? 31 : 20) + sun * 8};
  }

  function dispatch(state, stored) {
    const residual = state.load - state.generation;
    const battery = residual > 0 ? Math.min(7, stored * 60, residual)
      : -Math.min(10, (storageCapacity - stored) * 60 / .92, -residual);
    const imports = Math.min(gridLimit, Math.max(0, residual - battery));
    return {...state, battery, imports, unmet: Math.max(0, residual - battery - imports),
      stored: Math.max(0, Math.min(storageCapacity, stored - (battery > 0 ? battery : battery * .92) / 60))};
  }

  function scenario(minute, heatwave, transit) {
    // Scrubbing starts from the same midnight inventory for repeatable comparisons.
    let stored = 13;
    for (let cursor = 0; cursor < minute; cursor++) {
      stored = dispatch(sample(cursor, heatwave, transit), stored).stored;
    }
    return snapshot(minute, heatwave, transit, stored);
  }

  function snapshot(minute, heatwave, transit, stored) {
    return {...dispatch(sample(minute, heatwave, transit), stored), minute};
  }

  function advance(current, heatwave, transit) {
    return snapshot((current.minute + 1) % day, heatwave, transit, current.stored);
  }

  return {initialMinute, storageCapacity, gridLimit, population, jobs, districts, scenario, advance};
})();
