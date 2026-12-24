import { drawing } from '../config/projectConfig.js';
import { getFloorById } from '../data/index.js';

const header = ({ title, lead }) => `
  <header class="ed-header">
    <h2 class="ed-title">${title}</h2>
    <div class="ed-lead">${lead.map((p) => `<p>${p}</p>`).join('')}</div>
  </header>`;

const floorButtons = ({ floor, place }) => `
  <div class="ed-links">
    <button type="button" class="ed-link-btn" data-jump-floor="${floor}" data-jump-view="model">Lihat 3D ${place}</button>
    <button type="button" class="ed-link-btn" data-jump-floor="${floor}" data-jump-view="cad" aria-label="Lihat denah 2D ${place}">Denah 2D</button>
  </div>`;

export function renderConcept(container, concept) {
  const { feature, topics } = concept;
  const { w, h } = drawing.sheet;
  container.innerHTML = `
    ${header(concept)}
    <article class="ed-feature">
      <button type="button" class="ed-plan" data-jump-floor="${feature.floor}" data-jump-view="cad" aria-label="Lihat denah 2D ${feature.place}">
        <img src="${getFloorById(feature.floor).planImage}" alt="" width="${w}" height="${h}" loading="lazy" />
      </button>
      <div class="ed-feature-text">
        <h3>${feature.title}</h3>
        <p>${feature.text}</p>
        ${floorButtons(feature)}
      </div>
    </article>
    <div class="ed-rows">
      ${topics
        .map((t) => `<article class="ed-row"><h3>${t.title}</h3><p>${t.text}</p>${floorButtons(t)}</article>`)
        .join('')}
    </div>`;
}

export function renderStackSection(container, section) {
  container.innerHTML = `
    ${header(section)}
    <div id="floorStack"></div>
    <dl class="facts">
      ${section.facts.map((f) => `<div><dt>${f.label}</dt><dd>${f.value}</dd></div>`).join('')}
    </dl>`;
}
