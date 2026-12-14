import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_BUILDS } from '../data/presets';
import { evaluateCompatibility } from './compatibility';
import {
  computeBudgetAllocationPct,
  estimateRealWorldBenchmarks,
  findSafeUpgradeSuggestions,
  recommendBuildsForProfile,
} from './phase4';

test('computeBudgetAllocationPct sums cleanly to 100% across builds', () => {
  for (const preset of [PRESET_BUILDS[0], PRESET_BUILDS[18], PRESET_BUILDS[29]]) {
    const alloc = computeBudgetAllocationPct(preset.components);
    assert.equal(alloc.gpu + alloc.cpu + alloc.memoryStorage + alloc.platformOther, 100);
  }
});

test('recommendBuildsForProfile respects vendor preference and budget/workload ranking', () => {
  const gaming75k = recommendBuildsForProfile({
    budgetThb: 75000,
    workload: 'gaming',
    vendorPreference: 'AMD',
    limit: 3,
  });
  assert.equal(gaming75k.length, 3);
  assert.ok(gaming75k.every((r) => r.preset.vendor === 'AMD'));
  assert.ok(gaming75k[0].matchScore >= gaming75k[1].matchScore);

  const aiHigh = recommendBuildsForProfile({
    budgetThb: 185000,
    workload: 'local_ai',
    vendorPreference: 'ALL',
    limit: 3,
  });
  assert.ok(aiHigh[0].preset.components.gpu.vramGb >= 16);
});

test('estimateRealWorldBenchmarks scales FPS with upscaling toggle and computes AI VRAM capability', () => {
  const preset = PRESET_BUILDS[18]; // SET-19 (RX 9070 XT 16GB)
  const nativeBench = estimateRealWorldBenchmarks(preset, preset.components, false);
  const upscaleBench = estimateRealWorldBenchmarks(preset, preset.components, true);

  assert.equal(nativeBench.games.length, 5);
  assert.ok(upscaleBench.games[0].fps2k > nativeBench.games[0].fps2k);
  assert.match(nativeBench.creatorAi.maxLocalLlmLabelTh, /14B–24B/);
  assert.ok(nativeBench.creatorAi.blenderScore > 4000);
});

test('findSafeUpgradeSuggestions only proposes 100% compatible upgrades', () => {
  const midPreset = PRESET_BUILDS[10]; // SET-11 mid-range build
  const upgrades = findSafeUpgradeSuggestions(midPreset.components, 35000);
  assert.ok(upgrades.length >= 2);
  for (const u of upgrades) {
    assert.ok(u.costDeltaThb > 0);
    const nextComponents = { ...midPreset.components, [u.partKey]: u.nextValue };
    const report = evaluateCompatibility(nextComponents, new Set());
    assert.equal(report.isCompatible, true, `Upgrade ${u.titleTh} must pass 4-axis compatibility`);
  }
});
