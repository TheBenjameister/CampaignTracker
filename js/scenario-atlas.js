const SCENARIOS = [
  {
    id: "furnace-world",
    title: "Furnace World",
    index: "01",
    status: "Campaign layout",
    mapFormat: "PNG",
    source: "White Dwarf Bunker Mission 21",
    summary: "Five tectonic seams generate temporary resource markers across the Eastern Bulwark battlefield (T27).",
    objective: "Use temporary cache markers. The five seams are at centre, 15 inches to either side, and 10 inches above and below centre.",
    sourceUrl: "https://assets.warhammer-community.com/eng_21-12_wd_40k_bunker_missions-amquuhi6s1-edbdg3ofwk.pdf"
  },
  {
    id: "binharic-flux",
    title: "Binharic Flux",
    index: "02",
    status: "Campaign layout",
    mapFormat: "PNG",
    source: "White Dwarf Bunker Mission 24",
    summary: "Nine relays form a cross through the diagonal deployment zones at Wrath Battery (T34).",
    objective: "Label the centre and the four tips A and the four intermediate sites B. Use objective terrain where suitable, or a marker in open ground. Only active relays can be controlled.",
    sourceUrl: "https://assets.warhammer-community.com/eng_21-12_wd_40k_bunker_missions-amquuhi6s1-edbdg3ofwk.pdf"
  },
  {
    id: "intel-pickup",
    title: "Intel Pickup",
    index: "03",
    status: "Direct conversion",
    source: "White Dwarf Bunker Mission 26",
    summary: "Six asymmetric dead-drop ruins preserve the official Alpha, Beta and Gamma coordinates.",
    objective: "Prime and Null tokens are placed inside the appropriate labelled objective terrain each round.",
    sourceUrl: "https://assets.warhammer-community.com/eng_21-12_wd_40k_bunker_missions-amquuhi6s1-edbdg3ofwk.pdf"
  },
  {
    id: "fortified-attrition",
    title: "Fortified Attrition",
    index: "04",
    status: "Direct conversion",
    source: "White Dwarf Bunker Mission 29",
    summary: "Crossed corner deployments use an example legal placement of three fortified sites per player.",
    objective: "Players may reposition their three objective ruins while retaining the mission's legal-distance restrictions.",
    sourceUrl: "https://assets.warhammer-community.com/eng_21-12_wd_40k_bunker_missions-amquuhi6s1-edbdg3ofwk.pdf"
  },
  {
    id: "shield-and-blade",
    title: "Shield and Blade",
    index: "05",
    status: "Adapted layout",
    source: "White Dwarf Bunker Mission 1",
    summary: "Two protected home generators face one another across a line of four contested objective ruins.",
    objective: "GEN-A and GEN-B are generator objective terrain; the four numbered sites form the central battle line.",
    sourceUrl: "https://www.warhammer-community.com/en-gb/articles/YRFT9NYI/white-dwarf-issue-490-welcome-to-the-bunker/"
  },
  {
    id: "info-gheist-pursuit",
    title: "Info-Gheist Pursuit",
    index: "06",
    status: "Adapted layout",
    source: "White Dwarf Bunker Mission 3",
    summary: "Short-edge deployment creates a pursuit through four signal ruins toward a dangerous central storm eye.",
    objective: "Each signal-bearing ruin is objective terrain; the central eye carries the strongest mission effect.",
    sourceUrl: "https://www.warhammer-community.com/en-gb/downloads/white-dwarf/"
  },
  {
    id: "suffer-no-rivals",
    title: "Suffer No Rivals",
    index: "07",
    status: "Adapted layout",
    source: "White Dwarf Bunker Mission 4",
    summary: "Dense home cover protects priority targets while five objective ruins force both armies into the open.",
    objective: "The objective layout preserves territorial scoring so the Priority Target hunt cannot decide the battle alone.",
    sourceUrl: "https://www.warhammer-community.com/en-gb/downloads/white-dwarf/"
  },
  {
    id: "long-held-enmity",
    title: "Long-Held Enmity",
    index: "08",
    status: "Adapted layout",
    source: "White Dwarf Bunker Mission 5",
    summary: "Opposed spearheads converge on an exposed Honour objective with broken flanking lanes for wager-driven hunts.",
    objective: "The centre is intentionally dangerous; four other objective ruins prevent a single central brawl.",
    sourceUrl: "https://www.warhammer-community.com/en-gb/downloads/white-dwarf/"
  },
  {
    id: "defence-nexus",
    title: "Defence Nexus",
    index: "09",
    status: "Adapted layout",
    source: "White Dwarf Bunker Mission 6",
    summary: "Three outer defence nodes screen a rear command nexus, with two attacker relays sustaining forward pressure.",
    objective: "All six labelled ruins are objective terrain; the segmented wall is fortification terrain, not an objective.",
    sourceUrl: "https://www.warhammer-community.com/en-gb/downloads/white-dwarf/"
  },
  {
    id: "mobile-warfare",
    title: "Mobile Warfare",
    index: "10",
    status: "Adapted layout",
    source: "White Dwarf Bunker Mission 8",
    summary: "Six objective ruins form a ring linked by open movement lanes and opposed diagonal spearheads.",
    objective: "Prime status moves between the six sites; the sites and all terrain remain fixed.",
    sourceUrl: "https://www.warhammer-community.com/en-gb/downloads/white-dwarf/"
  },
  {
    id: "fell-tides",
    title: "Fell Tides",
    index: "11",
    status: "Rebuilt layout",
    source: "White Dwarf Bunker Mission 9",
    summary: "A six-site flux ring retains moving objectives without requiring physical terrain to drift across the table.",
    objective: "Move Alpha and Omega status tokens between two different fixed objective-terrain sites each round.",
    sourceUrl: "https://www.warhammer-community.com/en-gb/downloads/white-dwarf/"
  },
  {
    id: "glazers-creek",
    title: "Last Stand at Glazer's Creek",
    index: "12",
    status: "Rebuilt event layout",
    source: "White Dwarf 222 / June 2018",
    summary: "Three attacker wave edges surround a fortified compound containing the Store, Tower and Hospital.",
    objective: "The three compound ruins are fortified objective terrain; outside ruins provide covered wave approaches.",
    sourceUrl: "https://wh40k.lexicanum.com/wiki/Last_Stand_at_Glazer%27s_Creek"
  }
];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.querySelector("#scenario-grid").innerHTML = SCENARIOS.map((scenario) => {
  const format = scenario.mapFormat ?? "SVG";
  const image = `assets/deployments/white-dwarf/${scenario.id}.${format.toLowerCase()}`;
  return `
    <article class="scenario-card">
      <header class="scenario-card-header">
        <span class="scenario-index">${scenario.index}</span>
        <div>
          <p class="eyebrow">${escapeHtml(scenario.status)}</p>
          <h2>${escapeHtml(scenario.title)}</h2>
          <p class="scenario-source">${escapeHtml(scenario.source)}</p>
        </div>
      </header>

      <a class="scenario-diagram" href="${image}" target="_blank" rel="noreferrer" aria-label="Open the full ${escapeHtml(scenario.title)} battlefield map">
        <img src="${image}" alt="${escapeHtml(scenario.title)} battlefield map" loading="lazy">
      </a>

      <div class="scenario-card-body">
        <p>${escapeHtml(scenario.summary)}</p>
        <div class="scenario-objective-note">
          <span>Objective protocol</span>
          <p>${escapeHtml(scenario.objective)}</p>
        </div>
        <div class="scenario-actions">
          <a href="${image}" download>Download ${format}</a>
          <a href="${escapeHtml(scenario.sourceUrl)}" target="_blank" rel="noreferrer">Source context ↗</a>
        </div>
      </div>
    </article>`;
}).join("");

