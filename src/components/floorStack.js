/** Reads a data elevation such as "+7,00 m" as a number of metres. */
const metres = (floor) => parseFloat(floor.elevation.replace(',', '.').replace('−', '-'));

/** A split-level deck carries two levels, which stand below each other to leave its name room. */
const levels = (floor) => floor.elevation.replace(' / ', ' m<br>');

/** Draws the buildings side by side to their FFL elevations. Every bar carries `data-jump-floor`. */
export function renderFloorStack(container, { blocks, joined, pits = [] }, getFloors) {
  let edge = 0;
  const placed = blocks.map((block) => {
    const floors = getFloors(block.building);
    const left = edge;
    edge += block.width + (block.gap ?? 0);
    return { ...block, floors, left, right: left + block.width };
  });
  const span = edge;
  const bases = [...placed.flatMap((b) => b.floors), ...pits].map(metres);
  const top = Math.max(...placed.map((b) => metres(b.floors[0]) + b.topFloorHeight));
  const bottom = Math.min(...bases);

  const y = (m) => ((top - m) / (top - bottom)) * 100;
  const x = (m) => (m / span) * 100;

  // Narrow screens show the blocks as lists below each other, each under its own heading.
  const bars = placed.flatMap((b) => [
    `<h3 class="stack-group">${b.name}</h3>`,
    ...b.floors.map((f, i) => {
      const base = metres(f);
      const ceiling = i > 0 ? metres(b.floors[i - 1]) : base + b.topFloorHeight;
      const from = b.building === joined.building && base > joined.above ? 0 : b.left;
      return `
      <button type="button" class="stack-floor is-${b.building}" data-jump-floor="${f.id}"
        style="top:${y(ceiling)}%; bottom:${100 - y(base)}%; left:${x(from)}%; right:${100 - x(b.right)}%;">
        <span class="stack-code">${f.code}</span>
        <span class="stack-name">${f.title}</span>
        <span class="stack-elev">${levels(f)}</span>
      </button>`;
    }),
    ...pits.filter((p) => p.building === b.building).map((p) => {
      const base = metres(p);
      return `
      <button type="button" class="stack-floor is-pit" data-jump-floor="${p.floor}"
        style="top:${y(base + p.height)}%; bottom:${100 - y(base)}%; left:${x(b.left)}%; right:${100 - x(b.right)}%;">
        <span class="stack-code">${p.code}</span>
        <span class="stack-name">${p.name}</span>
        <span class="stack-elev">${p.elevation}</span>
      </button>`;
    }),
  ]);

  const bridges = placed.flatMap((b) =>
    b.floors
      .filter((f) => b.bridges?.floors.includes(f.id))
      .map((f) => {
        const from = b.bridges.side === 'left' ? b.left - b.bridges.length : b.right;
        return `<span class="stack-bridge" style="top:calc(${y(metres(f))}% - 5px); left:${x(from)}%; width:${x(b.bridges.length)}%;"></span>`;
      })
  );

  container.innerHTML = `
    <div class="stack" style="--ground:${y(0)}%;">${[...bars, ...bridges].join('')}<span class="stack-ground" style="left:calc(${x(placed.find((b) => b.building === joined.building).right)}% + 10px);">±0,00 m</span></div>
    <div class="stack-names" aria-hidden="true">
      ${placed.map((b) => `<span style="left:${x(b.left)}%;">${b.label}</span>`).join('')}
    </div>`;
}
