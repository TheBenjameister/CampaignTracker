import test from "node:test";
import assert from "node:assert/strict";
import {
  appendOwnershipEvent,
  computeFactionStats,
  incomeOwnerForWeek,
  ownerAtWeek
} from "../js/core.js";
import { access } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildWorld } from "../js/world.js";
import { MISSION_LIBRARY } from "../js/missions.js";

const territory = {
  id: "T02",
  rpValue: 2,
  lockedUntilPhase: 1
};

const campaign = {
  campaign: { week: 4, phase: 1 },
  factions: {
    alpha: { rpSpent: 1 },
    beta: { rpSpent: 0 },
    gamma: { rpSpent: 0 }
  },
  ownershipHistory: {
    T02: [
      { week: 0, owner: "alpha" },
      { week: 2, owner: "beta" }
    ]
  }
};

test("ownerAtWeek returns the latest capture", () => {
  assert.equal(ownerAtWeek(campaign.ownershipHistory.T02, 1), "alpha");
  assert.equal(ownerAtWeek(campaign.ownershipHistory.T02, 2), "beta");
});

test("income changes on the week after a capture", () => {
  assert.equal(incomeOwnerForWeek(campaign, "T02", 2), "alpha");
  assert.equal(incomeOwnerForWeek(campaign, "T02", 3), "beta");
});

test("stats total historical income and spending", () => {
  const stats = computeFactionStats(campaign, [territory]);
  assert.equal(stats.alpha.generated, 4);
  assert.equal(stats.alpha.balance, 3);
  assert.equal(stats.beta.generated, 4);
  assert.equal(stats.beta.weeklyIncome, 2);
});

test("ownership events replace same-week edits and collapse duplicates", () => {
  const copy = structuredClone(campaign);
  appendOwnershipEvent(copy, "T02", "gamma", 2);
  assert.deepEqual(copy.ownershipHistory.T02, [
    { week: 0, owner: "alpha" },
    { week: 2, owner: "gamma" }
  ]);
});

test("every capturable territory has a sourced campaign mission and local deployment image", async () => {
  const world = buildWorld();
  const battlefields = world.filter((territory) => !territory.headquartersFor);

  assert.equal(world.length, 55);
  assert.equal(battlefields.length, 52);
  assert.equal(new Set(battlefields.map((territory) => territory.missionId)).size, 42);
  assert.deepEqual(
    new Set(battlefields.map((territory) => territory.sourceBook)),
    new Set(["Armageddon", "Pariah Nexus", "Nachmund Gauntlet", "Dominatus", "White Dwarf Bunker"])
  );

  await Promise.all(battlefields.map((territory) => {
    assert.ok(territory.objectives.length >= 3);
    assert.ok(territory.victorBonus);
    assert.ok(territory.sourceFit.includes(territory.name));
    return access(fileURLToPath(new URL(`../${territory.deploymentImage}`, import.meta.url)));
  }));
});

test("the central defence ring contains nine walls and three cannon emplacements", () => {
  const world = buildWorld();
  const walls = world.filter((territory) => territory.defenceRole === "Curtain wall");
  const cannons = world.filter((territory) => territory.defenceRole === "Annihilator Cannon");

  assert.deepEqual(
    walls.map((territory) => territory.id),
    ["T12", "T14", "T17", "T20", "T23", "T27", "T40", "T41", "T42"]
  );
  assert.deepEqual(cannons.map((territory) => territory.id), ["T13", "T31", "T34"]);

  for (const territory of [...walls, ...cannons]) {
    assert.equal(territory.terrainId, "fortress");
    assert.match(territory.missionId, /^ring-/);
  }

  for (const territory of walls) {
    assert.match(territory.victorBonus, /Fortification asset/i);
  }

  for (const territory of cannons) {
    assert.match(territory.victorBonus, /5-inch blast marker/i);
    assert.match(territory.victorBonus, /non-finalist disruptor/i);
  }
});

test("the White Dwarf maps replace the defence-ring diagrams shared with the centre", () => {
  const world = buildWorld();
  const centreImages = new Set(world.filter((tile) => tile.lockedUntilPhase === 3)
    .map((tile) => tile.deploymentImage));
  const furnaceWorld = world.find((tile) => tile.id === "T27");
  const binharicFlux = world.find((tile) => tile.id === "T34");

  assert.equal(furnaceWorld.missionTitle, "Furnace World");
  assert.equal(furnaceWorld.deploymentImage, "assets/deployments/white-dwarf/furnace-world.png");
  assert.equal(furnaceWorld.objectiveTerrain, false);
  assert.equal(binharicFlux.missionTitle, "Binharic Flux");
  assert.equal(binharicFlux.deploymentImage, "assets/deployments/white-dwarf/binharic-flux.png");
  assert.equal(binharicFlux.objectiveTerrain, true);

  for (const tile of world.filter((tile) => tile.defenceRole)) {
    assert.ok(!centreImages.has(tile.deploymentImage), `${tile.id} reuses a Phase 3 map`);
  }
});

test("repeated missions are spaced apart on the campaign map", () => {
  const battlefields = buildWorld().filter((tile) => tile.missionId);
  for (const [index, first] of battlefields.entries()) {
    for (const second of battlefields.slice(index + 1)) {
      const distance = Math.max(
        Math.abs(first.q - second.q),
        Math.abs(first.r - second.r),
        Math.abs(first.row - second.row)
      );
      const pair = `${first.id} and ${second.id}`;

      if (first.missionId === second.missionId) {
        const minimum = first.lockedUntilPhase === 3 && second.lockedUntilPhase === 3 ? 2 : 3;
        assert.ok(distance >= minimum, `${pair} share a mission and are too close`);
      }
      if (first.deploymentImage === second.deploymentImage) {
        assert.ok(distance >= 2, `${pair} share a deployment image and are adjacent`);
      }
    }
  }
});

test("only the nine illustrated special locations are strategic", () => {
  const world = buildWorld();
  const strategicTerritories = world.filter((territory) => territory.strategic);
  const strategicIds = strategicTerritories
    .map((territory) => territory.id);

  assert.deepEqual(strategicIds, ["T05", "T07", "T10", "T22", "T28", "T38", "T44", "T49", "T52"]);

  for (const territory of strategicTerritories) {
    assert.equal(territory.draftCost, 2);
    assert.equal(territory.rpValue, 2);
    assert.ok(territory.strategicBonus);
  }

  for (const territory of world.filter((territory) => !territory.strategic)) {
    assert.equal(territory.strategicBonus, null);
  }
});

test("headquarters cannot be assaulted and have no mission data", () => {
  const headquarters = buildWorld().filter((territory) => territory.headquartersFor);

  assert.equal(headquarters.length, 3);
  for (const territory of headquarters) {
    assert.equal(territory.capturable, false);
    assert.equal(territory.missionId, undefined);
    assert.equal(territory.deploymentImage, undefined);
    assert.equal(territory.victorBonus, undefined);
  }
});

test("the central territory uses the three-alliance finale", () => {
  const centre = buildWorld().find((territory) => territory.id === "T25");
  assert.equal(centre.missionId, "arm-assault-gate");
  assert.match(centre.briefing, /third alliance/i);
  assert.match(centre.victorBonus, /wins the campaign/i);
});

test("the campaign page includes all five disposition agendas", async () => {
  const html = await readFile(fileURLToPath(new URL("../index.html", import.meta.url)), "utf8");

  for (const disposition of [
    "Take and Hold",
    "Purge the Foe",
    "Disruption",
    "Reconnaissance",
    "Priority Assets"
  ]) {
    assert.match(html, new RegExp(`>${disposition}<`));
  }

  assert.match(html, /territory mission decides victory and capture/i);
  assert.match(html, /no more than three Agenda Achieved results/i);
  assert.match(html, /never award RP or decide territory control/i);
});

test("mission wording follows the objective-terrain convention", async () => {
  const appSource = await readFile(fileURLToPath(new URL("../js/app.js", import.meta.url)), "utf8");
  const missionText = MISSION_LIBRARY
    .flatMap((mission) => [...mission.objectives, mission.warzone])
    .join("\n");

  assert.match(appSource, /That entire terrain area is the objective/i);
  assert.match(appSource, /Measure distances to or from an objective using the closest part/i);
  assert.doesNotMatch(missionText, /within range of (?:an?|the|that|this|each|any) objective/i);
  assert.doesNotMatch(missionText, /\bon (?:an?|the) [a-z -]*objective\b/i);

  const temporalRaid = MISSION_LIBRARY.find((mission) => mission.id === "arm-temporal-raid");
  assert.match(temporalRaid.briefing, /portable objective markers instead of terrain objectives/i);
  assert.match(temporalRaid.objectives.join(" "), /flat 40mm Chronal Anchor marker/i);

  for (const missionId of ["arm-metamorphosis", "arm-seal-rifts", "dom-sabotage"]) {
    const text = MISSION_LIBRARY.find((mission) => mission.id === missionId).objectives.join(" ");
    assert.match(text, /terrain remains/i);
  }
});

test("the scenario atlas contains the two campaign maps and its generated draft schematics", async () => {
  const scenarioIds = [
    "furnace-world",
    "binharic-flux",
    "intel-pickup",
    "fortified-attrition",
    "shield-and-blade",
    "info-gheist-pursuit",
    "suffer-no-rivals",
    "long-held-enmity",
    "defence-nexus",
    "mobile-warfare",
    "fell-tides",
    "glazers-creek"
  ];
  const officialTerrainSprites = [
    "polygon-ab.png",
    "large-cd.png",
    "large-efgh.png",
    "medium-capacitor-a.png",
    "medium-capacitor-b.png",
    "long-mixed-a.png",
    "long-mixed-b.png",
    "short-barricade.png",
    "short-pylons.png"
  ];

  const atlasHtml = await readFile(fileURLToPath(new URL("../scenario-atlas.html", import.meta.url)), "utf8");
  const atlasSource = await readFile(fileURLToPath(new URL("../js/scenario-atlas.js", import.meta.url)), "utf8");
  const indexHtml = await readFile(fileURLToPath(new URL("../index.html", import.meta.url)), "utf8");

  assert.match(atlasHtml, /id="scenario-grid"/);
  assert.match(atlasHtml, /terrain-area footprints/i);
  assert.match(atlasHtml, /dense buildings/i);
  assert.match(atlasHtml, /light barricades/i);
  assert.match(atlasHtml, /all sixteen footprints/i);
  assert.match(atlasHtml, /captured from the official 11th-edition Event Companion/i);
  assert.match(indexHtml, /href="scenario-atlas\.html"/);

  await Promise.all(["furnace-world", "binharic-flux"].map((id) => {
    assert.match(atlasSource, new RegExp(`id: "${id}"[^}]*mapFormat: "PNG"`));
    return access(fileURLToPath(new URL(`../assets/deployments/white-dwarf/${id}.png`, import.meta.url)));
  }));

  await Promise.all(officialTerrainSprites.map((file) =>
    access(fileURLToPath(new URL(`../assets/deployments/official-terrain/${file}`, import.meta.url)))
  ));

  const arrangementsAcrossAtlas = new Set();
  for (const id of scenarioIds) {
    assert.match(atlasSource, new RegExp(`id: "${id}"`));
    const svg = await readFile(fileURLToPath(new URL(`../assets/deployments/white-dwarf/${id}.svg`, import.meta.url)), "utf8");
    assert.match(svg, /viewBox="0 0 1200 940"/);
    assert.match(svg, /60 in battlefield width/);
    assert.match(svg, /data-kind="(?:objective-terrain|tectonic-seam)"/);
    assert.match(svg, /data-kind="ruin"/);
    assert.match(svg, /Terrain-area footprint/);
    assert.match(svg, /Dense feature/);
    assert.match(svg, /Light feature/);

    const arrangements = [...svg.matchAll(/data-arrangement="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(arrangements.length, 16, `${id} should use all sixteen official footprints`);
    assert.equal(new Set(arrangements).size, arrangements.length, `${id} should not duplicate a terrain arrangement`);
    arrangements.forEach((arrangement) => arrangementsAcrossAtlas.add(arrangement));

    const countFootprint = (type) => [...svg.matchAll(new RegExp(`data-footprint-type="${type}"`, "g"))].length;
    assert.equal(countFootprint("large"), 4, `${id} should contain four 7 x 11.5 footprints`);
    assert.equal(countFootprint("polygon"), 2, `${id} should contain two 8 x 11.5 right-angle polygons`);
    assert.equal(countFootprint("medium"), 4, `${id} should contain four 6 x 4 footprints`);
    assert.equal(countFootprint("long"), 2, `${id} should contain two 10 x 2.5 footprints`);
    assert.equal(countFootprint("short"), 4, `${id} should contain four 6 x 2 footprints`);
    assert.match(svg, /data-footprint-size="8 x 11\.5 polygon"/);
    assert.match(svg, /data:image\/png;base64,/);
    assert.doesNotMatch(svg, /href="\.\.\/official-terrain\//);
  }

  assert.equal(arrangementsAcrossAtlas.size, 16);
});
