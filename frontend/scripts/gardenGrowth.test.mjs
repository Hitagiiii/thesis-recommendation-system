/**
 * Garden growth mechanics: the fertilizer ladder and the height it
 * reports. The old height function spread the seven stages evenly
 * over 0..3000 and ignored SPECIES_STAGE_FERT, so a species with
 * non-uniform stage spacing reported the wrong ft (and the wrong gap
 * to its next stage) for most of its life.
 *
 *   npm run test:units
 */

import assert from "node:assert/strict";
import test from "node:test";

import {
  SPECIES_GROWTH_MARKERS,
  SPECIES_STAGE_FERT,
  SPECIES_STAGE_FT,
  TREE_GROWTH_TARGET,
  treeHeightByFertilizer,
  treeStageIndex,
} from "../src/data/knowledge.ts";

const SPECIES = Object.keys(SPECIES_STAGE_FERT);

test("the stage ladder and the marker captions share one fertilizer table", () => {
  for (const species of SPECIES) {
    assert.deepEqual(
      SPECIES_STAGE_FERT[species],
      SPECIES_GROWTH_MARKERS[species].map((marker) => marker.fert),
      species,
    );
  }
});

test("every stage fertilizer count reports that stage's painted height", () => {
  for (const species of SPECIES) {
    const ferts = SPECIES_STAGE_FERT[species];
    const fts = SPECIES_STAGE_FT[species];

    for (let i = 0; i < ferts.length; i += 1) {
      assert.equal(
        treeHeightByFertilizer(ferts[i], species),
        fts[i],
        `${species} at ${ferts[i]} fertilizer`,
      );
    }
  }
});

test("height is monotonic and lands on the ancient height at 3,000", () => {
  for (const species of SPECIES) {
    let previous = -1;

    for (let fert = 0; fert <= TREE_GROWTH_TARGET; fert += 10) {
      const height = treeHeightByFertilizer(fert, species);

      assert.ok(height >= previous, `${species} fell at ${fert}`);
      previous = height;
    }

    assert.equal(
      treeHeightByFertilizer(TREE_GROWTH_TARGET, species),
      SPECIES_STAGE_FT[species].at(-1),
    );
    assert.equal(
      treeHeightByFertilizer(TREE_GROWTH_TARGET + 999, species),
      SPECIES_STAGE_FT[species].at(-1),
    );
  }
});

test("stage indexes follow the same fertilizer ladder the heights use", () => {
  for (const species of SPECIES) {
    const markers = SPECIES_STAGE_FERT[species];

    for (let i = 0; i < markers.length; i += 1) {
      assert.equal(
        treeStageIndex(markers[i], species),
        i,
        `${species} at ${markers[i]} fertilizer`,
      );
    }
  }
});

test("a point between two stages interpolates toward the later height", () => {
  // Crimson: 400 -> 236 ft, 900 -> 756 ft. Halfway is > seed and < sapling.
  const height = treeHeightByFertilizer(650, "crimson");

  assert.ok(height > 236 && height < 756, `got ${height}`);
});
