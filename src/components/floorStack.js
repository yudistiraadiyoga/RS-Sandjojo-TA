/** Reads a data elevation such as "+7,00 m" as a number of metres. */
const metres = (floor) => parseFloat(floor.elevation.replace(',', '.').replace('−', '-'));

/** Draws two blocks to their FFL elevations. Every bar carries `data-jump-floor`. */
export function renderFloorStack(container, { west, east, gap, joinedAbove, bridgeFloors, topFloorHeight }, getFloors) {
  const westFloors = getFloors(west.building);
  const eastFloors = getFloors(east.building);
  const levels = [...westFloors, ...eastFloors].map(metres);
  const top = Math.max(...levels) + topFloorHeight;
  const bottom = Math.min(...levels);
  const span = west.width + gap + east.width;

  const y = (m) => ((top - m) / (top - bottom)) * 100;
  const x = (m) => (m / span) * 100;

  const bars = (floors, side) =>
    floors.map((f, i) => {
      const base = metres(f);
      const ceiling = i > 0 ? metres(floors[i - 1]) : base + topFloorHeight;
      const joined = side === 'east' && base > joinedAbove;
      const left = side === 'west' || joined ? 0 : x(west.width + gap);
      const right = side === 'west' ? x(gap + east.width) : 0;
      return `
      <button type="button" class="stack-floor is-${side}" data-jump-floor="${f.id}"
        style="top:${y(ceiling)}%; bottom:${100 - y(base)}%; left:${left}%; right:${right}%;">
        <span class="stack-code">${f.code}</span>
        <span class="stack-name">${f.title}</span>
        <span class="stack-elev">${f.elevation}</span>
      </button>`;
    });

  const bridges = westFloors
    .filter((f) => bridgeFloors.includes(f.id))
    .map(
      (f) =>
        `<span class="stack-bridge" style="top:calc(${y(metres(f))}% - 5px); left:${x(west.width)}%; width:${x(gap)}%;"></span>`
    );

  container.innerHTML = `
    <div class="stack" style="--ground:${y(0)}%;">
      ${[...bars(eastFloors, 'east'), ...bars(westFloors, 'west'), ...bridges].join('')}
    </div>
    <div class="stack-names" style="grid-template-columns:${west.width}fr ${gap}fr ${east.width}fr;" aria-hidden="true">
      <span>${west.label}</span><span>${east.label}</span>
    </div>`;
}
