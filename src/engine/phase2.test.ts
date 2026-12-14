import test from 'node:test';
import assert from 'node:assert/strict';
import { COOLERS, PRESET_BUILDS } from '../data/presets';
import {
  ASSEMBLY_STEPS,
  compareBuilds,
  estimateThermalProfile,
  getAssemblyProgress,
  getNextAssemblyStep,
} from './phase2';
import { PartId } from '../types/pc';

test('ASSEMBLY_STEPS defines all 8 parts in real-world PC installation order', () => {
  assert.equal(ASSEMBLY_STEPS.length, 8);
  assert.equal(ASSEMBLY_STEPS[0].partId, 'motherboard');
  assert.equal(ASSEMBLY_STEPS[1].partId, 'cpu');
  assert.equal(ASSEMBLY_STEPS[7].partId, 'glass_panel');
});

test('getNextAssemblyStep and getAssemblyProgress track guided installation accurately', () => {
  const allDetached = new Set<PartId>(ASSEMBLY_STEPS.map((s) => s.partId));
  assert.equal(getNextAssemblyStep(allDetached)?.partId, 'motherboard');
  assert.equal(getAssemblyProgress(allDetached).percent, 0);

  allDetached.delete('motherboard');
  assert.equal(getNextAssemblyStep(allDetached)?.partId, 'cpu');
  assert.equal(getAssemblyProgress(allDetached).installedCount, 1);

  const empty = new Set<PartId>();
  assert.equal(getNextAssemblyStep(empty), null);
  assert.equal(getAssemblyProgress(empty).isComplete, true);
  assert.equal(getAssemblyProgress(empty).percent, 100);
});

test('estimateThermalProfile reflects cooler efficiency and running vs off states', () => {
  const flagship = PRESET_BUILDS[25].components; // 9800X3D + RTX 5080 + AIO 360
  const runningAio = estimateThermalProfile(flagship, 'running');
  const offAio = estimateThermalProfile(flagship, 'off');
  const runningSingleTower = estimateThermalProfile(
    { ...flagship, cooler: COOLERS['air-single'] },
    'running'
  );

  assert.ok(runningAio.cpuTempC > offAio.cpuTempC);
  assert.ok(runningAio.airflowSpeedFactor > offAio.airflowSpeedFactor);
  assert.ok(
    runningAio.cpuTempC < runningSingleTower.cpuTempC,
    'AIO 360mm should keep CPU cooler than single-tower air cooler'
  );
  assert.ok(runningAio.intakeCfm > 0 && runningAio.exhaustCfm > 0);
});

test('compareBuilds accurately calculates budget, FPS, VRAM, and wattage deltas', () => {
  const mid = PRESET_BUILDS[12]; // SET-13 (~46,000 THB)
  const top = PRESET_BUILDS[29]; // SET-30 (~200,000 THB)
  const diff = compareBuilds(
    {
      components: mid.components,
      budgetThb: mid.targetBudgetThb,
      estimatedFps1080p: mid.estimatedFps1080p,
      estimatedFps2k: mid.estimatedFps2k,
      estimatedFps4k: mid.estimatedFps4k,
    },
    top
  );

  assert.equal(diff.priceDiffThb, 154000);
  assert.ok(diff.fps2kDiff > 100);
  assert.ok(diff.fps2kPercentDiff > 100);
  assert.equal(diff.vramDiffGb, 8);
  assert.equal(diff.ramDiffGb, 32);
  assert.ok(diff.wattageDiff > 200);
});
