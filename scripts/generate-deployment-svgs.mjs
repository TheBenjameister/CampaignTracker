import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_DIR = path.join(ROOT, "assets", "deployments", "white-dwarf");

const FIELD = { x: 120, y: 90, width: 960, height: 704, scale: 16 };
const COLORS = {
  defender: "#1e567c",
  attacker: "#a20f1a",
  neutral: "#d8d5ca",
  objective: "#d8a742",
  objectiveFill: "#f1dfad",
  terrainArea: "#5f6868",
  terrainAreaFill: "#c7c8c1",
  dense: "#2f8b76",
  denseEdge: "#a9ddd0",
  light: "#c69c3d",
  lightEdge: "#f2d894",
  exposed: "#89705d",
  flux: "#b784d6",
  seam: "#e36349"
};

const OFFICIAL_TERRAIN_SPRITES = {
  polygon: ["polygon-ab.png"],
  large: ["large-cd.png", "large-efgh.png"],
  medium: ["medium-capacitor-a.png", "medium-capacitor-b.png"],
  long: ["long-mixed-a.png", "long-mixed-b.png"],
  short: ["short-barricade.png", "short-pylons.png"]
};

const SPRITE_FILES = [...new Set(Object.values(OFFICIAL_TERRAIN_SPRITES).flat())];
const SPRITE_DATA = Object.fromEntries(await Promise.all(SPRITE_FILES.map(async (file) => {
  const source = path.join(ROOT, "assets", "deployments", "official-terrain", file);
  const encoded = (await readFile(source)).toString("base64");
  return [file, `data:image/png;base64,${encoded}`];
})));

const spriteId = (file) => `official-${file.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}`;

function renderSpriteDefinitions() {
  return SPRITE_FILES.map((file) => `<symbol id="${spriteId(file)}" viewBox="0 0 1 1" preserveAspectRatio="none">
    <image href="${SPRITE_DATA[file]}" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/>
  </symbol>`).join("\n");
}

// A deterministic library of distinct 11th-edition terrain-feature arrangements.
// The arrangements are drawn inside terrain areas, keeping the rules distinction
// between the footprint and the physical dense/light features placed upon it.
const TERRAIN_ARRANGEMENTS = [
  "paired-corners",
  "opposed-ruins",
  "courtyard",
  "split-manufactorum",
  "broken-perimeter",
  "twin-towers",
  "generator-shrine",
  "capacitor-yard",
  "shock-array",
  "barricade-line",
  "pylon-line",
  "container-stack",
  "staggered-walls",
  "gatehouse",
  "collapsed-hab",
  "relay-yard"
];

const FOOTPRINT_SPECS = {
  large: { width: 7, height: 11.5, count: 4, label: "7 x 11.5", shape: "rectangle" },
  polygon: { width: 8, height: 11.5, count: 2, label: "8 x 11.5 polygon", shape: "right-triangle" },
  medium: { width: 6, height: 4, count: 4, label: "6 x 4", shape: "rectangle" },
  long: { width: 10, height: 2.5, count: 2, label: "10 x 2.5", shape: "rectangle" },
  short: { width: 6, height: 2, count: 4, label: "6 x 2", shape: "rectangle" }
};

const OBJECTIVE_FOOTPRINTS = {
  "furnace-world": [],
  "binharic-flux": ["medium", "medium", "short", "short", "medium", "medium", "short", "short", "long"],
  "intel-pickup": ["medium", "medium", "short", "medium", "medium", "short"],
  "fortified-attrition": ["medium", "medium", "short", "medium", "medium", "short"],
  "shield-and-blade": ["large", "large", "medium", "medium", "medium", "medium"],
  "info-gheist-pursuit": ["large", "large", "polygon", "large", "large"],
  "suffer-no-rivals": ["large", "large", "polygon", "large", "large"],
  "long-held-enmity": ["large", "large", "medium", "large", "large"],
  "defence-nexus": ["large", "medium", "medium", "medium", "medium", "large"],
  "mobile-warfare": ["large", "medium", "large", "large", "medium", "large"],
  "fell-tides": ["large", "medium", "large", "large", "medium", "large"],
  "glazers-creek": ["medium", "medium", "medium"]
};

const point = (x, y) => `${FIELD.x + x * FIELD.scale},${FIELD.y + y * FIELD.scale}`;
const points = (values) => values.map(([x, y]) => point(x, y)).join(" ");
const fieldX = (value) => FIELD.x + value * FIELD.scale;
const fieldY = (value) => FIELD.y + value * FIELD.scale;

const zone = (side, polygon, label, labelAt) => ({ side, polygon, label, labelAt });
const ruin = (x, y, width = 7, height = 4.5, rotation = 0, extra = {}) => ({
  x, y, width, height, rotation, ...extra
});
const objective = (x, y, label, extra = {}) => ruin(x, y, 5.5, 4, 0, {
  objective: true,
  label,
  ...extra
});
const marker = (x, y, label, kind = "marker") => ({ x, y, label, kind });

const horizontalZones = (depth = 10, top = "Defender", bottom = "Attacker") => [
  zone("defender", [[0, 0], [60, 0], [60, depth], [0, depth]], `${top} deployment`, [30, depth / 2]),
  zone("attacker", [[0, 44 - depth], [60, 44 - depth], [60, 44], [0, 44]], `${bottom} deployment`, [30, 44 - depth / 2])
];

const verticalZones = (depth = 10) => [
  zone("defender", [[0, 0], [depth, 0], [depth, 44], [0, 44]], "Defender deployment", [depth / 2, 22]),
  zone("attacker", [[60 - depth, 0], [60, 0], [60, 44], [60 - depth, 44]], "Attacker deployment", [60 - depth / 2, 22])
];

const cornerZones = () => [
  zone("defender", [[0, 0], [28, 0], [0, 20]], "Defender deployment", [8, 6]),
  zone("attacker", [[60, 44], [32, 44], [60, 24]], "Attacker deployment", [52, 38])
];

const missions = [
  {
    id: "furnace-world",
    title: "Furnace World",
    subtitle: "Official deployment geometry with recommended 11th-edition ruin lanes",
    status: "Direct conversion",
    zones: horizontalZones(12),
    ruins: [
      ruin(7, 5, 8, 5, -4), ruin(53, 5, 8, 5, 4),
      ruin(7, 39, 8, 5, 4), ruin(53, 39, 8, 5, -4),
      ruin(6, 17, 7, 4, 8), ruin(54, 17, 7, 4, -8),
      ruin(6, 27, 7, 4, -8), ruin(54, 27, 7, 4, 8)
    ],
    markers: [
      marker(30, 22, "SEAM", "seam"), marker(15, 22, "SEAM", "seam"),
      marker(45, 22, "SEAM", "seam"), marker(30, 12, "SEAM", "seam"),
      marker(30, 32, "SEAM", "seam")
    ],
    measurementLines: [
      { from: [15, 22], to: [30, 22], label: "15 in" },
      { from: [30, 22], to: [45, 22], label: "15 in" },
      { from: [30, 12], to: [30, 22], label: "10 in" },
      { from: [30, 22], to: [30, 32], label: "10 in" }
    ],
    note: "No fixed objective terrain. Resource markers scatter 2D6 inches from the five seam points; the ruins deliberately leave clear scatter corridors."
  },
  {
    id: "binharic-flux",
    title: "Binharic Flux",
    subtitle: "Official A/B relay coordinates translated into objective terrain",
    status: "Direct conversion",
    zones: [
      zone("attacker", [[0, 0], [60, 0], [0, 22]], "Attacker deployment", [13, 7]),
      zone("defender", [[0, 44], [60, 44], [60, 22]], "Defender deployment", [47, 37])
    ],
    ruins: [
      objective(30, 22, "A"), objective(10, 22, "A"), objective(20, 22, "B"),
      objective(40, 22, "B"), objective(50, 22, "A"), objective(30, 6, "A"),
      objective(30, 14, "B"), objective(30, 30, "B"), objective(30, 38, "A"),
      ruin(7, 7, 7, 4.5, -12), ruin(52, 6, 7, 4.5, 12),
      ruin(8, 37, 7, 4.5, 12), ruin(53, 37, 7, 4.5, -12)
    ],
    measurementLines: [
      { from: [10, 22], to: [20, 22], label: "10 in" },
      { from: [20, 22], to: [30, 22], label: "10 in" },
      { from: [30, 22], to: [40, 22], label: "10 in" },
      { from: [40, 22], to: [50, 22], label: "10 in" },
      { from: [30, 6], to: [30, 14], label: "8 in" },
      { from: [30, 14], to: [30, 22], label: "8 in" },
      { from: [30, 22], to: [30, 30], label: "8 in" },
      { from: [30, 30], to: [30, 38], label: "8 in" }
    ],
    note: "Each labelled relay ruin is objective terrain. A sites are active in rounds 3 and 5; B sites are active in rounds 2 and 4."
  },
  {
    id: "intel-pickup",
    title: "Intel Pickup",
    subtitle: "Official dead-drop coordinates translated into six objective ruins",
    status: "Direct conversion",
    zones: horizontalZones(12),
    ruins: [
      objective(20, 16, "ALPHA", { owner: "defender" }),
      objective(50, 16, "GAMMA", { owner: "defender" }),
      objective(33, 12, "BETA", { owner: "defender" }),
      objective(10, 28, "ALPHA", { owner: "attacker" }),
      objective(40, 28, "GAMMA", { owner: "attacker" }),
      objective(27, 32, "BETA", { owner: "attacker" }),
      ruin(6, 6, 8, 5, -6), ruin(52, 6, 8, 5, 6),
      ruin(6, 38, 8, 5, 6), ruin(52, 38, 8, 5, -6),
      ruin(29, 22, 8, 4, 45)
    ],
    measurementLines: [
      { from: [20, 16], to: [30, 16], label: "10 in" },
      { from: [30, 16], to: [50, 16], label: "20 in" },
      { from: [10, 28], to: [30, 28], label: "20 in" },
      { from: [30, 28], to: [40, 28], label: "10 in" }
    ],
    note: "Alpha, Beta and Gamma identify each player's dead drops. Prime and Null tokens are placed within the chosen objective terrain each round."
  },
  {
    id: "fortified-attrition",
    title: "Fortified Attrition",
    subtitle: "Official territories with one legal example of six fortified objectives",
    status: "Direct conversion",
    zones: [
      zone("defender", [[0, 0], [30, 0], [30, 12], [16, 22], [0, 22]], "Defender deployment", [12, 7]),
      zone("attacker", [[60, 44], [30, 44], [30, 32], [44, 22], [60, 22]], "Attacker deployment", [48, 37])
    ],
    territoryPolygons: [
      { side: "defender", polygon: [[0, 0], [60, 0], [0, 44]], label: "Defender territory", labelAt: [43, 7] },
      { side: "attacker", polygon: [[60, 44], [60, 0], [0, 44]], label: "Attacker territory", labelAt: [17, 37] }
    ],
    ruins: [
      objective(9, 10, "D1", { owner: "defender" }),
      objective(29, 7, "D2", { owner: "defender" }),
      objective(47, 13, "D3", { owner: "defender" }),
      objective(13, 31, "A1", { owner: "attacker" }),
      objective(32, 37, "A2", { owner: "attacker" }),
      objective(51, 29, "A3", { owner: "attacker" }),
      ruin(24, 20, 7, 4, 45), ruin(36, 24, 7, 4, 45)
    ],
    note: "This is an example legal placement, not a mandatory one. Before deployment, players may reposition their three objective ruins while keeping the mission's edge, separation and quarter restrictions."
  },
  {
    id: "shield-and-blade",
    title: "Shield and Blade",
    subtitle: "Campaign adaptation with two home generators and four contested sites",
    status: "Adapted layout",
    zones: horizontalZones(10),
    ruins: [
      objective(15, 6, "GEN-A", { owner: "defender", special: "generator" }),
      objective(45, 38, "GEN-B", { owner: "attacker", special: "generator" }),
      objective(10, 22, "1"), objective(25, 22, "2"),
      objective(35, 22, "3"), objective(50, 22, "4"),
      ruin(31, 7, 8, 5, 0), ruin(29, 37, 8, 5, 0),
      ruin(17, 15, 7, 4, 18), ruin(43, 29, 7, 4, 18)
    ],
    note: "GEN-A and GEN-B are shield-generator objective terrain. The four midfield ruins create a clear blade-like lane across the table."
  },
  {
    id: "info-gheist-pursuit",
    title: "Info-Gheist Pursuit",
    subtitle: "Short-edge pursuit through five signal-bearing ruins",
    status: "Adapted layout",
    zones: verticalZones(10),
    ruins: [
      objective(18, 12, "SIGNAL 1"), objective(42, 12, "SIGNAL 2"),
      objective(30, 22, "EYE"),
      objective(18, 32, "SIGNAL 3"), objective(42, 32, "SIGNAL 4"),
      ruin(5, 8, 7, 5, 0), ruin(5, 35, 7, 5, 0),
      ruin(55, 8, 7, 5, 0), ruin(55, 35, 7, 5, 0),
      ruin(30, 10, 6, 4, 90), ruin(30, 34, 6, 4, 90)
    ],
    markers: [marker(30, 22, "STORM EYE", "flux")],
    note: "The short-edge deployment encourages a running pursuit. Each signal ruin is objective terrain; the centre is the loudest info-gheist source."
  },
  {
    id: "suffer-no-rivals",
    title: "Suffer No Rivals",
    subtitle: "Protected approach lanes for priority-target hunting",
    status: "Adapted layout",
    zones: horizontalZones(10),
    ruins: [
      objective(15, 14, "1"), objective(45, 14, "2"), objective(30, 22, "3"),
      objective(15, 30, "4"), objective(45, 30, "5"),
      ruin(8, 6, 8, 5, -8), ruin(30, 6, 8, 5, 0), ruin(52, 6, 8, 5, 8),
      ruin(8, 38, 8, 5, 8), ruin(30, 38, 8, 5, 0), ruin(52, 38, 8, 5, -8),
      ruin(7, 22, 6, 5, 90), ruin(53, 22, 6, 5, 90)
    ],
    note: "Dense home ruins give Priority Targets somewhere to manoeuvre without making them untouchable. Five objective ruins prevent the hunt from replacing territorial play."
  },
  {
    id: "long-held-enmity",
    title: "Long-Held Enmity",
    subtitle: "Opposed spearheads converging on a central honour ground",
    status: "Adapted layout",
    zones: cornerZones(),
    ruins: [
      objective(12, 12, "OATH A", { owner: "defender" }),
      objective(48, 32, "OATH B", { owner: "attacker" }),
      objective(30, 22, "HONOUR"), objective(18, 30, "1"), objective(42, 14, "2"),
      ruin(7, 28, 8, 5, 18), ruin(53, 16, 8, 5, 18),
      ruin(24, 11, 7, 4, -20), ruin(36, 33, 7, 4, -20),
      ruin(24, 33, 7, 4, 20), ruin(36, 11, 7, 4, 20)
    ],
    note: "The central Honour objective is deliberately exposed. The diagonal spearheads create decisive clashes while the flanking ruins support wager-driven hunting."
  },
  {
    id: "defence-nexus",
    title: "Defence Nexus",
    subtitle: "Layered assault through three outer nodes to a command nexus",
    status: "Adapted layout",
    zones: horizontalZones(10),
    ruins: [
      objective(30, 7, "NEXUS", { owner: "defender", special: "nexus" }),
      objective(14, 21, "OUTER 1"), objective(30, 21, "OUTER 2"), objective(46, 21, "OUTER 3"),
      objective(20, 35, "RELAY 1", { owner: "attacker" }),
      objective(40, 35, "RELAY 2", { owner: "attacker" }),
      ruin(8, 7, 8, 5, -8), ruin(52, 7, 8, 5, 8),
      ruin(7, 29, 7, 5, 12), ruin(53, 29, 7, 5, -12),
      ruin(22, 14, 6, 4, 90), ruin(38, 14, 6, 4, 90)
    ],
    wallLines: [
      { from: [6, 15], to: [22, 15] }, { from: [38, 15], to: [54, 15] }
    ],
    note: "The three OUTER objective ruins form the defensive line. The NEXUS anchors the defender's rear while two attacker relays prevent a static siege."
  },
  {
    id: "mobile-warfare",
    title: "Mobile Warfare",
    subtitle: "Six fixed objectives linked by open retasking lanes",
    status: "Adapted layout",
    zones: cornerZones(),
    ruins: [
      objective(15, 13, "P1"), objective(30, 10, "P2"), objective(45, 13, "P3"),
      objective(15, 31, "P4"), objective(30, 34, "P5"), objective(45, 31, "P6"),
      ruin(7, 22, 6, 4, 90), ruin(53, 22, 6, 4, 90),
      ruin(23, 22, 5, 3.5, 45), ruin(37, 22, 5, 3.5, 45)
    ],
    routeLines: [
      [[15, 13], [30, 10], [45, 13], [45, 31], [30, 34], [15, 31], [15, 13]],
      [[15, 13], [45, 31]], [[45, 13], [15, 31]]
    ],
    note: "Prime tokens move between the six fixed objective ruins. The dashed routes are visual movement lanes, not walls or special terrain."
  },
  {
    id: "fell-tides",
    title: "Fell Tides",
    subtitle: "Fixed objective terrain with roaming Alpha and Omega flux tokens",
    status: "Rebuilt layout",
    zones: horizontalZones(10),
    ruins: [
      objective(15, 12, "SITE 1", { token: "ALPHA" }), objective(30, 10, "SITE 2"),
      objective(45, 12, "SITE 3"), objective(15, 32, "SITE 4"),
      objective(30, 34, "SITE 5"), objective(45, 32, "SITE 6", { token: "OMEGA" }),
      ruin(7, 21, 7, 4, 90), ruin(53, 23, 7, 4, 90),
      ruin(23, 22, 6, 3.5, -12), ruin(37, 22, 6, 3.5, 12)
    ],
    markers: [marker(15, 12, "ALPHA", "flux"), marker(45, 32, "OMEGA", "flux")],
    routeLines: [
      [[15, 12], [30, 10], [45, 12], [45, 32], [30, 34], [15, 32], [15, 12]]
    ],
    note: "At the start of each round, move the Alpha and Omega tokens to two different sites. The objective terrain remains fixed; only the flux status moves."
  },
  {
    id: "glazers-creek",
    title: "Last Stand at Glazer's Creek",
    subtitle: "Phase 3 siege rebuild with a central fortified compound",
    status: "Rebuilt event layout",
    zones: [
      zone("attacker", [[0, 0], [60, 0], [60, 4], [0, 4]], "Wave entry", [30, 2]),
      zone("attacker", [[0, 0], [4, 0], [4, 44], [0, 44]], "Wave entry", [2, 22]),
      zone("attacker", [[56, 0], [60, 0], [60, 44], [56, 44]], "Wave entry", [58, 22]),
      zone("defender", [[20, 13], [40, 13], [40, 31], [20, 31]], "Defender compound", [30, 22])
    ],
    ruins: [
      objective(25, 18, "STORE"), objective(35, 18, "TOWER"), objective(30, 27, "HOSPITAL"),
      ruin(8, 10, 8, 5, -8), ruin(52, 10, 8, 5, 8),
      ruin(8, 34, 8, 5, 8), ruin(52, 34, 8, 5, -8),
      ruin(14, 22, 6, 4, 90), ruin(46, 22, 6, 4, 90)
    ],
    wallLines: [
      { from: [20, 13], to: [40, 13] }, { from: [40, 13], to: [40, 31] },
      { from: [40, 31], to: [20, 31] }, { from: [20, 31], to: [20, 13] }
    ],
    note: "The attacker enters in successive waves from any marked edge. STORE, TOWER and HOSPITAL are fortified objective terrain within the defender's compound."
  }
];

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function footprintDimensions(item) {
  const quarterTurns = Math.round((item.rotation ?? 0) / 90) % 2;
  return quarterTurns === 0
    ? { width: item.width, height: item.height }
    : { width: item.height, height: item.width };
}

function footprintFits(item) {
  const size = footprintDimensions(item);
  return item.x - size.width / 2 >= 0
    && item.x + size.width / 2 <= 60
    && item.y - size.height / 2 >= 0
    && item.y + size.height / 2 <= 44;
}

function footprintsOverlap(a, b, margin = 0.65) {
  const aSize = footprintDimensions(a);
  const bSize = footprintDimensions(b);
  return Math.abs(a.x - b.x) < (aSize.width + bSize.width) / 2 + margin
    && Math.abs(a.y - b.y) < (aSize.height + bSize.height) / 2 + margin;
}

function objectiveRotation(type, item, index) {
  if (type === "long") return 0;
  if (type === "short") {
    return Math.abs(item.x - 30) < 4 && Math.abs(item.y - 22) > 2 ? 90 : 0;
  }
  if (type === "polygon") {
    if (item.x < 30 && item.y < 22) return 0;
    if (item.x >= 30 && item.y < 22) return 90;
    if (item.x >= 30 && item.y >= 22) return 180;
    return 270;
  }
  return index % 2 === 0 ? 0 : 180;
}

function deterministicNoise(x, y, seed) {
  const value = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

function buildOfficialTerrain(mission, missionIndex) {
  const remaining = Object.fromEntries(Object.entries(FOOTPRINT_SPECS).map(([type, spec]) => [type, spec.count]));
  const objectives = mission.ruins.filter((item) => item.objective);
  const objectiveTypes = OBJECTIVE_FOOTPRINTS[mission.id] ?? [];

  if (objectiveTypes.length !== objectives.length) {
    throw new Error(`${mission.id}: expected ${objectives.length} objective-footprint assignments, received ${objectiveTypes.length}`);
  }

  const placed = objectives.map((item, index) => {
    const type = objectiveTypes[index];
    const spec = FOOTPRINT_SPECS[type];
    if (!spec || remaining[type] <= 0) {
      throw new Error(`${mission.id}: invalid or exhausted ${type} objective footprint`);
    }
    remaining[type] -= 1;
    const candidate = {
      ...item,
      width: spec.width,
      height: spec.height,
      rotation: objectiveRotation(type, item, index),
      footprintType: type,
      footprintLabel: spec.label,
      footprintShape: spec.shape
    };
    if (!footprintFits(candidate)) {
      throw new Error(`${mission.id}: objective ${item.label} places a ${spec.label} footprint beyond the battlefield`);
    }
    return candidate;
  });

  for (let first = 0; first < placed.length; first += 1) {
    for (let second = first + 1; second < placed.length; second += 1) {
      if (footprintsOverlap(placed[first], placed[second], 0.15)) {
        throw new Error(`${mission.id}: objective footprints ${placed[first].label} and ${placed[second].label} overlap`);
      }
    }
  }

  const fillOrder = ["large", "polygon", "medium", "long", "short"]
    .flatMap((type) => Array.from({ length: remaining[type] }, () => type));

  fillOrder.forEach((type, fillIndex) => {
    const spec = FOOTPRINT_SPECS[type];
    const rotations = type === "polygon" ? [0, 90, 180, 270] : [0, 90];
    const candidates = [];

    for (const rotation of rotations) {
      const quarterTurns = Math.round(rotation / 90) % 2;
      const placedWidth = quarterTurns === 0 ? spec.width : spec.height;
      const placedHeight = quarterTurns === 0 ? spec.height : spec.width;
      for (let y = placedHeight / 2; y <= 44 - placedHeight / 2 + 0.001; y += 1) {
        for (let x = placedWidth / 2; x <= 60 - placedWidth / 2 + 0.001; x += 1) {
          const candidate = {
            x,
            y,
            width: spec.width,
            height: spec.height,
            rotation,
            footprintType: type,
            footprintLabel: spec.label,
            footprintShape: spec.shape
          };
          if (placed.some((item) => footprintsOverlap(candidate, item))) continue;

          const distanceScore = placed.length === 0
            ? -Math.hypot(x - (missionIndex % 2 === 0 ? 8 : 52), y - (missionIndex % 3 === 0 ? 7 : 37))
            : Math.min(...placed.map((item) => {
              const dx = (x - item.x) / 60;
              const dy = (y - item.y) / 44;
              return Math.hypot(dx, dy);
            }));
          const edgeBalance = -Math.abs((x / 60) - 0.5) * 0.015 - Math.abs((y / 44) - 0.5) * 0.01;
          const variation = deterministicNoise(x, y, missionIndex * 19 + fillIndex) * 0.004;
          candidates.push({ candidate, score: distanceScore + edgeBalance + variation });
        }
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    if (!candidates.length) {
      throw new Error(`${mission.id}: could not place the complete official 16-footprint set`);
    }
    placed.push(candidates[0].candidate);
  });

  const typeCounters = {};
  return placed.map((item) => {
    typeCounters[item.footprintType] = (typeCounters[item.footprintType] ?? 0) + 1;
    return { ...item, footprintId: `${item.footprintType}-${typeCounters[item.footprintType]}` };
  });
}

function renderZone(item, opacity = 0.52) {
  const color = COLORS[item.side] ?? COLORS.neutral;
  const [labelX, labelY] = item.labelAt;
  return `
    <polygon points="${points(item.polygon)}" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-width="2"/>
    <text x="${fieldX(labelX)}" y="${fieldY(labelY)}" class="zone-label" text-anchor="middle">${escapeXml(item.label)}</text>`;
}

function renderPhysicalFeatures(arrangement, width, height) {
  const left = -width / 2;
  const top = -height / 2;
  const right = width / 2;
  const bottom = height / 2;
  const dense = COLORS.dense;
  const denseEdge = COLORS.denseEdge;
  const light = COLORS.light;
  const lightEdge = COLORS.lightEdge;
  const wall = Math.max(5, Math.min(width, height) * 0.105);
  const thin = Math.max(3, wall * 0.55);
  const pad = Math.max(7, Math.min(width, height) * 0.15);
  const densePath = (d, strokeWidth = wall) => `<path d="${d}" fill="none" stroke="${dense}" stroke-width="${strokeWidth}" stroke-linecap="square" stroke-linejoin="miter"/>`;
  const denseHighlight = (d, strokeWidth = Math.max(1.5, wall * 0.2)) => `<path d="${d}" fill="none" stroke="${denseEdge}" stroke-opacity="0.76" stroke-width="${strokeWidth}"/>`;
  const lightPath = (d, strokeWidth = thin) => `<path d="${d}" fill="none" stroke="${light}" stroke-width="${strokeWidth}" stroke-linecap="square" stroke-dasharray="${thin * 1.8} ${thin * 0.75}"/>`;
  const lightHighlight = (d) => `<path d="${d}" fill="none" stroke="${lightEdge}" stroke-width="1.5" stroke-opacity="0.8"/>`;

  switch (arrangement) {
    case "paired-corners": {
      const a = `M ${left + pad} ${bottom - pad} V ${top + pad} H ${left + width * 0.48}`;
      const b = `M ${right - pad} ${top + pad} V ${bottom - pad} H ${left + width * 0.58}`;
      return densePath(a) + denseHighlight(a) + densePath(b, wall * 0.82) + denseHighlight(b);
    }
    case "opposed-ruins": {
      const a = `M ${left + pad} ${top + height * 0.18} H ${left + width * 0.48} V ${top + height * 0.47}`;
      const b = `M ${right - pad} ${bottom - height * 0.18} H ${left + width * 0.52} V ${bottom - height * 0.47}`;
      return densePath(a) + denseHighlight(a) + densePath(b) + denseHighlight(b);
    }
    case "courtyard": {
      const a = `M ${left + pad} ${top + pad} V ${bottom - pad} H ${right - pad} V ${top + height * 0.62}`;
      const b = `M ${left + width * 0.43} ${top + pad} H ${right - pad}`;
      return densePath(a) + denseHighlight(a) + lightPath(b) + lightHighlight(b);
    }
    case "split-manufactorum": {
      const a = `M ${left + pad} ${bottom - pad} V ${top + pad} H ${left + width * 0.42}`;
      const b = `M ${right - pad} ${top + pad} V ${bottom - pad} H ${left + width * 0.66}`;
      const c = `M ${left + width * 0.47} ${top + height * 0.28} V ${bottom - height * 0.28}`;
      return densePath(a) + denseHighlight(a) + densePath(b) + denseHighlight(b) + lightPath(c);
    }
    case "broken-perimeter": {
      const a = `M ${left + pad} ${top + height * 0.44} V ${top + pad} H ${left + width * 0.37}`;
      const b = `M ${left + width * 0.62} ${top + pad} H ${right - pad} V ${top + height * 0.39}`;
      const c = `M ${right - pad} ${top + height * 0.66} V ${bottom - pad} H ${left + width * 0.63}`;
      const d = `M ${left + width * 0.37} ${bottom - pad} H ${left + pad} V ${top + height * 0.68}`;
      return [a, b, c, d].map((path) => densePath(path, wall * 0.78) + denseHighlight(path)).join("");
    }
    case "twin-towers": {
      const radius = Math.max(8, Math.min(width, height) * 0.2);
      return `<circle cx="${left + width * 0.3}" cy="0" r="${radius}" fill="${dense}" stroke="${denseEdge}" stroke-width="2"/>
        <circle cx="${right - width * 0.3}" cy="0" r="${radius}" fill="${dense}" stroke="${denseEdge}" stroke-width="2"/>
        ${lightPath(`M ${left + width * 0.42} 0 H ${right - width * 0.42}`)}`;
    }
    case "generator-shrine": {
      const radius = Math.max(10, Math.min(width, height) * 0.26);
      const points = Array.from({ length: 8 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / 8 - Math.PI / 8;
        return `${Math.cos(angle) * radius},${Math.sin(angle) * radius}`;
      }).join(" ");
      return `<polygon points="${points}" fill="${dense}" stroke="${denseEdge}" stroke-width="2"/>
        <circle r="${radius * 0.48}" fill="#172328" stroke="${light}" stroke-width="${thin}"/>
        ${[0, 90, 180, 270].map((angle) => `<rect x="${-thin / 2}" y="${-radius - pad * 0.9}" width="${thin}" height="${pad * 0.8}" fill="${light}" transform="rotate(${angle})"/>`).join("")}`;
    }
    case "capacitor-yard": {
      const radius = Math.max(7, Math.min(width, height) * 0.16);
      return `${[-0.24, 0, 0.24].map((offset, index) => `<g transform="translate(${offset * width} ${index % 2 ? -height * 0.1 : height * 0.1})">
          <circle r="${radius}" fill="${dense}" stroke="${denseEdge}" stroke-width="2"/>
          <circle r="${radius * 0.42}" fill="#172328" stroke="${denseEdge}" stroke-width="1"/>
        </g>`).join("")}
        ${lightPath(`M ${left + pad} ${bottom - pad} H ${right - pad}`)}`;
    }
    case "shock-array": {
      const coilRadius = Math.max(6, Math.min(width, height) * 0.14);
      return `${[-0.28, 0, 0.28].map((offset) => `<g transform="translate(${offset * width} 0)">
          <circle r="${coilRadius}" fill="none" stroke="${light}" stroke-width="${thin}"/>
          <path d="M ${-coilRadius * 0.5} ${coilRadius * 0.15} L 0 ${-coilRadius * 0.58} L ${coilRadius * 0.5} ${coilRadius * 0.15}" fill="none" stroke="${lightEdge}" stroke-width="2"/>
        </g>`).join("")}
        ${densePath(`M ${left + pad} ${bottom - pad} H ${right - pad}`, wall * 0.58)}`;
    }
    case "barricade-line": {
      const y1 = -height * 0.18;
      const y2 = height * 0.2;
      return lightPath(`M ${left + pad} ${y1} H ${left + width * 0.44} M ${left + width * 0.56} ${y2} H ${right - pad}`, wall * 0.72)
        + lightHighlight(`M ${left + pad} ${y1} H ${left + width * 0.44} M ${left + width * 0.56} ${y2} H ${right - pad}`);
    }
    case "pylon-line": {
      const size = Math.max(5, Math.min(width, height) * 0.14);
      return `${[-0.33, -0.11, 0.11, 0.33].map((offset) => `<rect x="${offset * width - size / 2}" y="${-size / 2}" width="${size}" height="${size}" transform="rotate(45 ${offset * width} 0)" fill="${light}" stroke="${lightEdge}" stroke-width="1.5"/>`).join("")}
        ${denseHighlight(`M ${left + pad} 0 H ${right - pad}`, 2)}`;
    }
    case "container-stack": {
      const boxWidth = width * 0.26;
      const boxHeight = height * 0.28;
      return `${[
        [left + pad, top + pad], [left + pad + boxWidth * 0.84, top + pad + boxHeight * 0.72],
        [right - pad - boxWidth, bottom - pad - boxHeight], [right - pad - boxWidth * 1.84, bottom - pad - boxHeight * 1.72]
      ].map(([x, y], index) => `<rect x="${x}" y="${y}" width="${boxWidth}" height="${boxHeight}" rx="2" fill="${index % 2 ? light : dense}" stroke="${index % 2 ? lightEdge : denseEdge}" stroke-width="2"/>`).join("")}`;
    }
    case "staggered-walls": {
      const a = `M ${left + pad} ${top + height * 0.28} H ${left + width * 0.6}`;
      const b = `M ${right - pad} ${bottom - height * 0.28} H ${left + width * 0.4}`;
      const c = `M 0 ${top + height * 0.36} V ${bottom - height * 0.36}`;
      return densePath(a) + denseHighlight(a) + densePath(b) + denseHighlight(b) + lightPath(c);
    }
    case "gatehouse": {
      const a = `M ${left + pad} ${bottom - pad} V ${top + pad} H ${left + width * 0.38}`;
      const b = `M ${right - pad} ${bottom - pad} V ${top + pad} H ${left + width * 0.62}`;
      return densePath(a) + denseHighlight(a) + densePath(b) + denseHighlight(b)
        + lightPath(`M ${left + width * 0.4} ${top + pad} H ${left + width * 0.6}`);
    }
    case "collapsed-hab": {
      const a = `M ${left + pad} ${top + pad} H ${right - pad} V ${top + height * 0.48}`;
      const b = `M ${left + pad} ${bottom - pad} V ${top + height * 0.54} H ${left + width * 0.48}`;
      return densePath(a) + denseHighlight(a) + densePath(b, wall * 0.7) + denseHighlight(b)
        + `<path d="M ${left + width * 0.52} ${bottom - pad} l ${pad * 0.7} ${-pad * 0.7} l ${pad * 0.7} ${pad * 0.7}" fill="none" stroke="${COLORS.exposed}" stroke-width="${thin}"/>`;
    }
    case "relay-yard":
    default: {
      const tower = Math.max(7, Math.min(width, height) * 0.17);
      return `<rect x="${-tower}" y="${-tower}" width="${tower * 2}" height="${tower * 2}" transform="rotate(45)" fill="${dense}" stroke="${denseEdge}" stroke-width="2"/>
        ${lightPath(`M ${left + pad} ${top + pad} L ${-tower * 1.2} ${-tower * 1.2} M ${tower * 1.2} ${tower * 1.2} L ${right - pad} ${bottom - pad}`)}
        <circle cx="${left + width * 0.28}" cy="${bottom - height * 0.28}" r="${tower * 0.55}" fill="${light}" stroke="${lightEdge}" stroke-width="2"/>
        <circle cx="${right - width * 0.28}" cy="${top + height * 0.28}" r="${tower * 0.55}" fill="${light}" stroke="${lightEdge}" stroke-width="2"/>`;
    }
  }
}

function renderTerrain(item, index, missionIndex) {
  const cx = fieldX(item.x);
  const cy = fieldY(item.y);
  const width = item.width * FIELD.scale;
  const height = item.height * FIELD.scale;
  const x = -width / 2;
  const y = -height / 2;
  const border = item.objective ? COLORS.objective : COLORS.terrainArea;
  const fill = item.objective ? COLORS.objectiveFill : COLORS.terrainAreaFill;
  const objectiveClass = item.objective ? " objective-terrain" : "";
  const ownerColor = item.owner ? COLORS[item.owner] : border;
  const label = item.label ? escapeXml(item.label) : `R${index + 1}`;
  const arrangementIndex = (missionIndex * 7 + index) % TERRAIN_ARRANGEMENTS.length;
  const arrangement = item.arrangement ?? TERRAIN_ARRANGEMENTS[arrangementIndex];
  const polygonFootprint = item.footprintShape === "right-triangle";
  const trianglePath = `M ${x} ${y + height} H ${x + width} V ${y} Z`;
  const clipId = `terrain-clip-${missionIndex}-${index}`;
  const spriteChoices = OFFICIAL_TERRAIN_SPRITES[item.footprintType];
  const sprite = spriteChoices[(missionIndex + index) % spriteChoices.length];
  const clipShape = polygonFootprint
    ? `<path d="${trianglePath}"/>`
    : `<rect x="${x}" y="${y}" width="${width}" height="${height}"/>`;
  const footprint = polygonFootprint
    ? `<path d="${trianglePath}" fill="${fill}" stroke="${border}" stroke-width="${item.objective ? 4 : 2}" ${item.objective ? "stroke-dasharray=\"9 6\"" : ""}/>`
    : `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" stroke="${border}" stroke-width="${item.objective ? 4 : 2}" ${item.objective ? "stroke-dasharray=\"9 6\"" : ""}/>`;
  const neutralTerrainMedallion = !item.objective && ["large", "polygon"].includes(item.footprintType)
    ? `<g>
        <circle r="22" fill="#435b58" fill-opacity="0.96" stroke="#f4f1e7" stroke-width="3"/>
        <path d="M -11 10 V -9 H 9 M -2 -9 V 2 H 11 V 10" fill="none" stroke="#f4f1e7" stroke-width="4" stroke-linecap="square"/>
      </g>`
    : "";

  return `
    <g transform="translate(${cx} ${cy}) rotate(${item.rotation ?? 0})" class="terrain${objectiveClass}" data-kind="${item.objective ? "objective-terrain" : "ruin"}" data-arrangement="${arrangement}" data-footprint-type="${item.footprintType}" data-footprint-size="${item.footprintLabel}">
      <defs><clipPath id="${clipId}">${clipShape}</clipPath></defs>
      ${footprint}
      <image href="${SPRITE_DATA[sprite]}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none" clip-path="url(#${clipId})"/>
      ${neutralTerrainMedallion}
      ${item.objective ? `<g transform="rotate(${-(item.rotation ?? 0)})">
        <path d="M 0 -17 L 17 0 L 0 17 L -17 0 Z" fill="${ownerColor}" stroke="#fff4d5" stroke-width="3"/>
        <text x="0" y="36" class="objective-label" text-anchor="middle">${label}</text>
      </g>` : ""}
    </g>`;
}

function renderMarker(item) {
  const x = fieldX(item.x);
  const y = fieldY(item.y);
  if (item.kind === "seam") {
    return `<g transform="translate(${x} ${y})" data-kind="tectonic-seam">
      <path d="M0-17 5-6 17-10 9 0 17 10 5 6 0 17-5 6-17 10-9 0-17-10-5-6Z" fill="${COLORS.seam}" stroke="#ffe4dc" stroke-width="2"/>
      <text x="0" y="31" class="marker-label" text-anchor="middle">${escapeXml(item.label)}</text>
    </g>`;
  }
  const fill = item.kind === "flux" ? COLORS.flux : COLORS.objective;
  return `<g transform="translate(${x} ${y})" data-kind="${escapeXml(item.kind)}">
    <circle r="18" fill="${fill}" stroke="#f7e6ff" stroke-width="3"/>
    <circle r="10" fill="#151b1e" stroke="#f7e6ff" stroke-width="1"/>
    <text x="0" y="34" class="marker-label" text-anchor="middle">${escapeXml(item.label)}</text>
  </g>`;
}

function renderMeasurement(item) {
  const [x1, y1] = item.from;
  const [x2, y2] = item.to;
  const horizontal = Math.abs(y2 - y1) < Math.abs(x2 - x1);
  const labelX = fieldX((x1 + x2) / 2) + (horizontal ? 0 : 22);
  const labelY = fieldY((y1 + y2) / 2) + (horizontal ? -10 : 4);
  return `<g class="measurement">
    <line x1="${fieldX(x1)}" y1="${fieldY(y1)}" x2="${fieldX(x2)}" y2="${fieldY(y2)}" marker-start="url(#measure-arrow)" marker-end="url(#measure-arrow)"/>
    <text x="${labelX}" y="${labelY}" text-anchor="middle">${escapeXml(item.label)}</text>
  </g>`;
}

function renderRoute(route) {
  return `<polyline points="${points(route)}" class="route-line"/>`;
}

function renderMission(mission, missionIndex) {
  const officialTerrain = buildOfficialTerrain(mission, missionIndex);
  const territoryPolygons = (mission.territoryPolygons ?? []).map((item) => renderZone(item, 0.12)).join("");
  const zones = mission.zones.map((item) => renderZone(item)).join("");
  const routes = (mission.routeLines ?? []).map(renderRoute).join("");
  const walls = (mission.wallLines ?? []).map((item) =>
    `<line x1="${fieldX(item.from[0])}" y1="${fieldY(item.from[1])}" x2="${fieldX(item.to[0])}" y2="${fieldY(item.to[1])}" class="fortification-line"/>`
  ).join("");
  const terrain = officialTerrain.map((item, index) => renderTerrain(item, index, missionIndex)).join("");
  const markers = (mission.markers ?? []).map(renderMarker).join("");
  const measurements = (mission.measurementLines ?? []).map(renderMeasurement).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 940" role="img" aria-labelledby="title desc">
  <title id="title">${escapeXml(mission.title)} deployment and terrain plan</title>
  <desc id="desc">A mathematical 60 by 44 inch battlefield diagram showing deployment zones, the complete official sixteen-piece 11th-edition terrain footprint set and objective terrain for ${escapeXml(mission.title)}.</desc>
  <defs>
    <pattern id="small-grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M32 0H0V32" fill="none" stroke="#344041" stroke-opacity="0.12" stroke-width="1"/>
    </pattern>
    <pattern id="large-grid" width="160" height="160" patternUnits="userSpaceOnUse">
      <rect width="160" height="160" fill="url(#small-grid)"/>
      <path d="M160 0H0V160" fill="none" stroke="#344041" stroke-opacity="0.2" stroke-width="1.5"/>
    </pattern>
    <marker id="measure-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
      <path d="M0 0L10 5 0 10Z" fill="#3c4647"/>
    </marker>
    <style>
      text { font-family: Inter, Segoe UI, Arial, sans-serif; fill: #242c2d; }
      .zone-label { fill: #ffffff; font-size: 14px; font-weight: 850; letter-spacing: 1.6px; text-transform: uppercase; paint-order: stroke; stroke: #263031; stroke-width: 5px; }
      .objective-label { fill: #2b2720; font-size: 13px; font-weight: 900; letter-spacing: 0.8px; paint-order: stroke; stroke: #fff4d5; stroke-width: 4px; }
      .marker-label { fill: #2b2720; font-size: 12px; font-weight: 900; letter-spacing: 0.7px; paint-order: stroke; stroke: #f4efe2; stroke-width: 5px; }
      .measurement line { stroke: #3c4647; stroke-width: 1.5; stroke-dasharray: 4 4; }
      .measurement text { fill: #242c2d; font-size: 12px; font-weight: 800; paint-order: stroke; stroke: #e9e5da; stroke-width: 4px; }
      .route-line { fill: none; stroke: #d8a742; stroke-opacity: 0.48; stroke-width: 3; stroke-dasharray: 12 10; }
      .fortification-line { stroke: #b9b4a4; stroke-width: 9; stroke-linecap: square; stroke-dasharray: 30 8; }
      .axis-label { font-size: 12px; fill: #5f6868; }
      .legend-label { font-size: 13px; fill: #3f4949; }
      .note { font-size: 14px; fill: #4f5959; }
    </style>
  </defs>

  <rect width="1200" height="940" fill="#e6e3da"/>
  <text x="120" y="34" font-size="30" font-family="Georgia, serif" fill="#202829">${escapeXml(mission.title)}</text>
  <text x="120" y="60" font-size="13" fill="#606968" letter-spacing="1.2">${escapeXml(mission.status.toUpperCase())} // ${escapeXml(mission.subtitle)}</text>

  <rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}" fill="#cfcdc4" stroke="#252e2f" stroke-width="4"/>
  <rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.width}" height="${FIELD.height}" fill="url(#large-grid)"/>
  ${territoryPolygons}
  ${zones}
  <line x1="${fieldX(30)}" y1="${fieldY(0)}" x2="${fieldX(30)}" y2="${fieldY(44)}" stroke="#283233" stroke-opacity="0.24" stroke-dasharray="5 7"/>
  <line x1="${fieldX(0)}" y1="${fieldY(22)}" x2="${fieldX(60)}" y2="${fieldY(22)}" stroke="#283233" stroke-opacity="0.24" stroke-dasharray="5 7"/>
  ${routes}
  ${walls}
  ${terrain}
  ${measurements}
  ${markers}

  <text x="${FIELD.x}" y="${FIELD.y - 12}" class="axis-label">60 in battlefield width</text>
  <text x="${FIELD.x - 18}" y="${FIELD.y + FIELD.height / 2}" class="axis-label" text-anchor="middle" transform="rotate(-90 ${FIELD.x - 18} ${FIELD.y + FIELD.height / 2})">44 in battlefield depth</text>

  <g transform="translate(120 824)">
    <rect width="20" height="20" fill="${COLORS.defender}"/><text x="30" y="15" class="legend-label">Defender deployment</text>
    <rect x="220" width="20" height="20" fill="${COLORS.attacker}"/><text x="250" y="15" class="legend-label">Attacker deployment</text>
    <rect x="430" width="36" height="20" rx="3" fill="${COLORS.terrainAreaFill}" stroke="${COLORS.terrainArea}" stroke-width="2" stroke-dasharray="5 3"/><text x="476" y="15" class="legend-label">Terrain-area footprint</text>
    <path d="M690 16V4H726" fill="none" stroke="${COLORS.dense}" stroke-width="7"/><text x="740" y="15" class="legend-label">Dense feature</text>
    <path d="M890 10H930" fill="none" stroke="${COLORS.light}" stroke-width="6" stroke-dasharray="8 4"/><text x="944" y="15" class="legend-label">Light feature</text>
    <rect y="34" width="36" height="20" rx="3" fill="${COLORS.objectiveFill}" stroke="${COLORS.objective}" stroke-width="2" stroke-dasharray="5 3"/><text x="46" y="49" class="legend-label">Objective terrain area</text>
    <text x="270" y="49" class="legend-label">Official set: 4x 7x11.5, 2x 8x11.5 polygons, 4x 6x4, 2x 10x2.5 and 4x 6x2.</text>
  </g>
  <text x="120" y="894" class="note">${escapeXml(mission.note)}</text>
  <text x="1080" y="920" class="axis-label" text-anchor="end">Official terrain captures // campaign objective overlay</text>
</svg>`;
}

await mkdir(OUTPUT_DIR, { recursive: true });
await Promise.all(missions.map(async (mission, missionIndex) => {
  const output = path.join(OUTPUT_DIR, `${mission.id}.svg`);
  await writeFile(output, renderMission(mission, missionIndex), "utf8");
}));

console.log(`Generated ${missions.length} deployment diagrams in ${OUTPUT_DIR}`);

