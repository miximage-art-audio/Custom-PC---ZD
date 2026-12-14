import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_BUILDS } from '../data/presets';
import { evaluateCompatibility } from './compatibility';
import {
  CASE_FINISH_LIST,
  createSavedBuildRecord,
  DEFAULT_APPEARANCE,
  formatQuotationSummaryText,
  loadSavedBuildsFromStorage,
  parseImportedBuildJson,
  persistSavedBuildsToStorage,
  resolveBuildComponentsFromIds,
  resolveRgbHex,
  RGB_THEMES,
  serializeBuildForExport,
  StorageLike,
} from './phase3';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test('RGB themes and case finishes define complete visual studio catalogs', () => {
  assert.equal(RGB_THEMES.length, 7);
  assert.equal(CASE_FINISH_LIST.length, 4);
  assert.equal(resolveRgbHex('auto', 'Intel', 0), 0x38bdf8);
  assert.equal(resolveRgbHex('auto', 'AMD', 0), 0xf59e0b);
  assert.equal(resolveRgbHex('crimson', 'AMD', 0), 0xef4444);

  const rainbowA = resolveRgbHex('rainbow', 'AMD', 0.1);
  const rainbowB = resolveRgbHex('rainbow', 'AMD', 2.4);
  assert.notEqual(rainbowA, rainbowB);
});

test('Saved builds persist cleanly and resolve all 8 components from IDs', () => {
  const storage = createMemoryStorage();
  const preset = PRESET_BUILDS[18]; // SET-19
  const appearance = {
    rgbTheme: 'cyber_cyan' as const,
    caseFinish: 'snow_white' as const,
    rgbBrightness: 90,
  };

  const record = createSavedBuildRecord(
    'My Dream 2K White Rig',
    preset.id,
    preset.components,
    preset.targetBudgetThb,
    appearance,
    new Date('2026-12-14T10:00:00.000Z')
  );

  persistSavedBuildsToStorage(storage, [record]);
  const loaded = loadSavedBuildsFromStorage(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].name, 'My Dream 2K White Rig');
  assert.equal(loaded[0].appearance.caseFinish, 'snow_white');

  const resolved = resolveBuildComponentsFromIds(loaded[0].componentIds);
  assert.ok(resolved);
  assert.equal(resolved.cpu.id, preset.components.cpu.id);
  assert.equal(resolved.gpu.id, preset.components.gpu.id);
});

test('JSON export and import round-trip preserves components and appearance safely', () => {
  const preset = PRESET_BUILDS[29]; // SET-30
  const report = evaluateCompatibility(preset.components, new Set());
  const appearance = {
    rgbTheme: 'rainbow' as const,
    caseFinish: 'titanium' as const,
    rgbBrightness: 75,
  };

  const exported = serializeBuildForExport(
    'Flagship AI Rig',
    preset,
    preset.components,
    report,
    appearance,
    preset.targetBudgetThb,
    new Date('2026-12-14T10:30:00.000Z')
  );

  const json = JSON.stringify(exported);
  const imported = parseImportedBuildJson(json);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.buildName, 'Flagship AI Rig');
    assert.equal(imported.basePreset.id, 'SET-30');
    assert.equal(imported.components.gpu.id, preset.components.gpu.id);
    assert.equal(imported.appearance.rgbTheme, 'rainbow');
    assert.equal(imported.appearance.caseFinish, 'titanium');
    assert.equal(imported.appearance.rgbBrightness, 75);
  }

  const badImport = parseImportedBuildJson('{ invalid json');
  assert.equal(badImport.ok, false);

  const missingIds = parseImportedBuildJson(JSON.stringify({ componentIds: { cpu: 'unknown' } }));
  assert.equal(missingIds.ok, false);
});

test('Quotation summary formatter produces complete Thai spec sheet text', () => {
  const preset = PRESET_BUILDS[18];
  const report = evaluateCompatibility(preset.components, new Set());
  const text = formatQuotationSummaryText(
    'สเปคเล่นเกม 2K',
    preset,
    preset.components,
    report,
    preset.targetBudgetThb,
    'RF-20261214-1234'
  );

  assert.match(text, /RF-20261214-1234/);
  assert.match(text, /AMD Ryzen 7 9700X/);
  assert.match(text, /Radeon RX 9070 XT/);
  assert.match(text, /75,000 บาท/);
  assert.match(text, /ผ่านมาตรฐาน 100%/);
  assert.equal(DEFAULT_APPEARANCE.caseFinish, 'obsidian');
});
