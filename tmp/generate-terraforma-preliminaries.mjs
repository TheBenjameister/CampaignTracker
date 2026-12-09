const TYPE_INDEX = {
  'lg-rect': 0,
  'lg-tri': 1,
  'md-rect': 2,
  'long-line': 3,
  'short-line': 4,
};

const SYMMETRY_INDEX = { rot180: 0, mirrorV: 1, mirrorH: 2, none: 3 };

class BitWriter {
  constructor() {
    this.bytes = [];
    this.current = 0;
    this.bitPosition = 0;
  }

  write(value, bitCount) {
    for (let i = 0; i < bitCount; i += 1) {
      this.current |= ((value >> i) & 1) << this.bitPosition;
      this.bitPosition += 1;
      if (this.bitPosition === 8) {
        this.bytes.push(this.current);
        this.current = 0;
        this.bitPosition = 0;
      }
    }
  }

  finish() {
    const output = this.bytes.slice();
    if (this.bitPosition > 0) output.push(this.current);
    return Uint8Array.from(output);
  }
}

function toBase64Url(bytes) {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function toNativeLandscape(piece) {
  return {
    ...piece,
    x: 44 - piece.y,
    y: piece.x,
    rot: ((piece.rot || 0) + 90) % 360,
  };
}

function encodeLayout(layout) {
  const writer = new BitWriter();
  const sources = layout.pieces.map(toNativeLandscape);

  // Matched-play board preset; landscape; selected symmetry; no deployment.
  writer.write(0, 2);
  writer.write(1, 1);
  writer.write(SYMMETRY_INDEX[layout.symmetry], 2);
  writer.write(0, 4);
  writer.write(sources.length, 5);

  // Native board is 44 x 60, so x uses 8 bits and y uses 8 bits.
  for (const piece of sources) {
    writer.write(TYPE_INDEX[piece.type], 3);
    writer.write(Math.round(piece.x * 4), 8);
    writer.write(Math.round(piece.y * 4), 8);
    writer.write(Math.round(piece.rot / 15) % 24, 5);
    writer.write(piece.flip ? 1 : 0, 1);
    writer.write(piece.objective ? 1 : 0, 1);
    if (layout.symmetry !== 'none') writer.write(piece.linked ? 1 : 0, 1);
  }

  const body = writer.finish();
  return toBase64Url(Uint8Array.from([0xE4, ...body]));
}

const p = (type, x, y, rot = 0, objective = false, linked = false, flip = false) => ({
  type, x, y, rot, objective, linked, flip,
});

const layouts = [
  {
    slug: 'furnace-world',
    name: 'Furnace World — five seam corridors',
    symmetry: 'rot180',
    pieces: [
      p('lg-rect', 7, 7, 90, false, true),
      p('lg-rect', 53, 7, 90, false, true),
      p('lg-tri', 18, 7, 90, false, true),
      p('md-rect', 7, 22, 90, false, true),
      p('md-rect', 25, 5, 0, false, true),
      p('long-line', 25, 18, 0, false, true),
      p('short-line', 7, 15, 90, false, true),
      p('short-line', 7, 29, 90, false, true),
    ],
  },
  {
    slug: 'binharic-flux',
    name: 'Binharic Flux — nine-node cross',
    symmetry: 'none',
    pieces: [
      p('lg-rect', 7, 7, 90),
      p('lg-rect', 53, 7, 90),
      p('lg-rect', 7, 37, 90),
      p('lg-rect', 53, 37, 90),
      p('lg-tri', 17, 6, 90),
      p('lg-tri', 43, 38, 270),
      p('md-rect', 30, 14, 0, true),
      p('md-rect', 30, 22, 0, true),
      p('md-rect', 30, 30, 0, true),
      p('md-rect', 7, 30, 90),
      p('long-line', 30, 6, 0, true),
      p('long-line', 30, 38, 0, true),
      p('short-line', 10, 22, 90, true),
      p('short-line', 20, 22, 90, true),
      p('short-line', 40, 22, 90, true),
      p('short-line', 50, 22, 90, true),
    ],
  },
  {
    slug: 'intel-pickup',
    name: 'Intel Pickup — six labelled caches',
    symmetry: 'rot180',
    pieces: [
      p('lg-rect', 20, 16, 90, true, true),
      p('lg-rect', 50, 16, 90, true, true),
      p('lg-tri', 33, 12, 90, true, true),
      p('md-rect', 7, 7, 0, false, true),
      p('md-rect', 53, 7, 0, false, true),
      p('long-line', 30, 18, 0, false, true),
      p('short-line', 7, 22, 90, false, true),
      p('short-line', 25, 5, 0, false, true),
    ],
  },
  {
    slug: 'fortified-attrition',
    name: 'Fortified Attrition — legal example objectives',
    symmetry: 'rot180',
    pieces: [
      p('lg-rect', 12, 12, 90, true, true),
      p('lg-rect', 36, 8, 90, true, true),
      p('lg-tri', 12, 30, 90, true, true),
      p('md-rect', 25, 14, 0, false, true),
      p('md-rect', 46, 26, 0, false, true),
      p('long-line', 30, 18, 0, false, true),
      p('short-line', 6, 22, 90, false, true),
      p('short-line', 30, 5, 0, false, true),
    ],
  },
  {
    slug: 'defence-nexus',
    name: 'Defence Nexus — four outer objectives',
    symmetry: 'rot180',
    pieces: [
      p('lg-rect', 18, 16, 90, true, true),
      p('lg-rect', 42, 16, 90, true, true),
      p('lg-tri', 30, 8, 90, false, true),
      p('md-rect', 8, 8, 0, false, true),
      p('md-rect', 52, 8, 0, false, true),
      p('long-line', 30, 18, 0, false, true),
      p('short-line', 8, 22, 90, false, true),
      p('short-line', 52, 22, 90, false, true),
    ],
  },
  {
    slug: 'fell-tides',
    name: 'Fell Tides — five drifting flux nodes',
    symmetry: 'none',
    pieces: [
      p('lg-rect', 8, 8, 90),
      p('lg-rect', 52, 8, 90),
      p('lg-rect', 8, 36, 90),
      p('lg-rect', 52, 36, 90),
      p('lg-tri', 18, 7, 90),
      p('lg-tri', 42, 37, 270),
      p('md-rect', 30, 6, 0),
      p('md-rect', 30, 14, 0),
      p('md-rect', 30, 30, 0),
      p('md-rect', 30, 38, 0),
      p('long-line', 10, 14, 0),
      p('long-line', 30, 22, 0, true),
      p('short-line', 6, 22, 90, true),
      p('short-line', 18, 22, 90, true),
      p('short-line', 42, 22, 90, true),
      p('short-line', 54, 22, 90, true),
    ],
  },
  {
    slug: 'glazers-creek',
    name: "Last Stand at Glazer's Creek — fortified compound",
    symmetry: 'none',
    pieces: [
      p('lg-rect', 23, 18, 0, true),
      p('lg-rect', 37, 18, 0, true),
      p('lg-rect', 23, 30, 0, true),
      p('lg-rect', 37, 30, 0),
      p('lg-tri', 9, 9, 90),
      p('lg-tri', 51, 35, 270),
      p('md-rect', 30, 10, 0),
      p('md-rect', 15, 22, 90),
      p('md-rect', 45, 22, 90),
      p('md-rect', 30, 38, 0),
      p('long-line', 30, 12, 0),
      p('long-line', 30, 36, 0),
      p('short-line', 16, 14, 90),
      p('short-line', 44, 14, 90),
      p('short-line', 16, 34, 90),
      p('short-line', 44, 34, 90),
    ],
  },
];

for (const layout of layouts) {
  const code = encodeLayout(layout);
  console.log(JSON.stringify({
    slug: layout.slug,
    name: layout.name,
    code,
    url: `https://terraformatabletop.com/#l=${code}`,
  }));
}
