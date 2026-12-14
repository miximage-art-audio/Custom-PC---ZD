import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CASES,
  COOLERS,
  CPUS,
  GPUS,
  MOTHERBOARDS,
  PRESET_BUILDS,
  PSUS,
  RAMS,
} from '../data/presets';
import {
  calculateRecommendedPsuWattage,
  evaluateCompatibility,
  findBestPresetForBudget,
} from './compatibility';

test('dataset contains all 30 reference presets covering 10k-200k THB', () => {
  assert.equal(PRESET_BUILDS.length, 30);
  const intelCount = PRESET_BUILDS.filter((p) => p.vendor === 'Intel').length;
  const amdCount = PRESET_BUILDS.filter((p) => p.vendor === 'AMD').length;
  assert.equal(intelCount, 14);
  assert.equal(amdCount, 16);
  assert.equal(PRESET_BUILDS[0].targetBudgetThb, 10000);
  assert.equal(PRESET_BUILDS[29].targetBudgetThb, 200000);
});

test('all 30 reference presets pass 4-axis compatibility validation with zero errors', () => {
  for (const preset of PRESET_BUILDS) {
    const report = evaluateCompatibility(preset.components);
    assert.equal(
      report.isCompatible,
      true,
      `Preset ${preset.id} failed compatibility: ${report.errors.map((e) => e.id).join(', ')}`
    );
    assert.equal(report.canBoot, true, `Preset ${preset.id} should be bootable`);
  }
});

test('PSU formula matches (CPU TDP + GPU TDP) * 1.35 + 100W', () => {
  assert.equal(calculateRecommendedPsuWattage(125, 250), Math.ceil((125 + 250) * 1.35 + 100));
  assert.equal(calculateRecommendedPsuWattage(170, 360), Math.ceil((170 + 360) * 1.35 + 100));
});

test('Socket and DDR4/DDR5 lock catches mismatches', () => {
  const base = PRESET_BUILDS[11].components; // LGA1851 DDR5
  const badSocket = evaluateCompatibility({
    ...base,
    motherboard: MOTHERBOARDS['b760m-d4'], // LGA1700 DDR4
  });
  assert.equal(badSocket.isCompatible, false);
  assert.ok(badSocket.errors.some((e) => e.id === 'socket-mismatch'));
  assert.ok(badSocket.errors.some((e) => e.id === 'ram-generation-mismatch'));

  const badRamOnAm5 = evaluateCompatibility({
    ...PRESET_BUILDS[12].components, // AM5
    ram: RAMS['32g-d4-3200'],
  });
  assert.equal(badRamOnAm5.isCompatible, false);
  assert.ok(badRamOnAm5.errors.some((e) => e.id === 'platform-ddr5-lock'));
});

test('ATX 3.1 12V-2x6 rule rejects non-ATX3.1 PSU with RTX 5070+', () => {
  const report = evaluateCompatibility({
    ...PRESET_BUILDS[16].components, // RTX 5070
    psu: PSUS['750w-gold'], // Not ATX 3.1
  });
  assert.equal(report.isCompatible, false);
  assert.ok(report.errors.some((e) => e.id === 'psu-missing-12v2x6'));
});

test('Thermal and clearance rules enforce cooler on K/X3D chips and case fitment', () => {
  const missingCooler = evaluateCompatibility({
    ...PRESET_BUILDS[20].components, // 9800X3D
    cooler: COOLERS['stock'],
  });
  assert.equal(missingCooler.isCompatible, false);
  assert.ok(missingCooler.errors.some((e) => e.id === 'cooler-mandatory'));

  const badCase = evaluateCompatibility({
    ...PRESET_BUILDS[25].components, // ATX mobo + RTX 5080 (348mm) + AIO 360
    pcCase: CASES['matx-compact'], // mATX + max 310mm + no 360
  });
  assert.equal(badCase.isCompatible, false);
  assert.ok(badCase.errors.some((e) => e.id === 'gpu-length-clearance'));
  assert.ok(badCase.errors.some((e) => e.id === 'mobo-case-formfactor'));
  assert.ok(badCase.errors.some((e) => e.id === 'aio-360-clearance'));
});

test('Smart Bottleneck and 4-DIMM DDR5 warnings fire accurately', () => {
  const bottleneck = evaluateCompatibility({
    ...PRESET_BUILDS[25].components,
    cpu: CPUS['r5-5500'],
    motherboard: MOTHERBOARDS['b550m-d4'],
    ram: RAMS['32g-d4-3200'],
    gpu: GPUS['rtx-5080-16g'],
  });
  assert.ok(bottleneck.warnings.some((w) => w.id === 'cpu-bottleneck'));

  const fourDimm = evaluateCompatibility({
    ...PRESET_BUILDS[18].components,
    ram: RAMS['64g-d5-6000-4dimm'],
  });
  assert.equal(fourDimm.isCompatible, true);
  assert.ok(fourDimm.warnings.some((w) => w.id === 'ddr5-4dimm-warning'));
});

test('Assembly POST check allows open glass panel but blocks boot on missing CPU/RAM', () => {
  const openGlass = evaluateCompatibility(
    PRESET_BUILDS[18].components,
    new Set(['glass_panel'])
  );
  assert.equal(openGlass.canBoot, true);
  assert.equal(openGlass.postErrorCode, 'NONE');

  const noCpu = evaluateCompatibility(
    PRESET_BUILDS[18].components,
    new Set(['cpu'])
  );
  assert.equal(noCpu.canBoot, false);
  assert.equal(noCpu.postErrorCode, 'CPU');

  const noRam = evaluateCompatibility(
    PRESET_BUILDS[18].components,
    new Set(['ram'])
  );
  assert.equal(noRam.canBoot, false);
  assert.equal(noRam.postErrorCode, 'DRAM');
});

test('findBestPresetForBudget picks nearest preset matching vendor filter', () => {
  const best = findBestPresetForBudget(PRESET_BUILDS, 74000, 'AMD');
  assert.equal(best.id, 'SET-19');
  const bestIntel = findBestPresetForBudget(PRESET_BUILDS, 125000, 'Intel');
  assert.equal(bestIntel.id, 'SET-25');
});
