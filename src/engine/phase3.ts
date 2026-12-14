import {
  BuildComponents,
  BuildPreset,
  CompatibilityReport,
  Vendor,
} from '../types/pc';
import {
  CASES,
  COOLERS,
  CPUS,
  GPUS,
  MOTHERBOARDS,
  PRESET_BUILDS,
  PSUS,
  RAMS,
  SSDS,
} from '../data/presets';

export type RgbThemeId =
  | 'auto'
  | 'amber'
  | 'cyber_cyan'
  | 'emerald'
  | 'crimson'
  | 'arctic'
  | 'rainbow';

export type CaseFinishId = 'obsidian' | 'snow_white' | 'titanium' | 'stealth';

export interface StudioAppearance {
  rgbTheme: RgbThemeId;
  caseFinish: CaseFinishId;
  rgbBrightness: number; // 0..100
}

export const DEFAULT_APPEARANCE: StudioAppearance = {
  rgbTheme: 'auto',
  caseFinish: 'obsidian',
  rgbBrightness: 85,
};

export interface RgbThemeMeta {
  id: RgbThemeId;
  labelTh: string;
  swatchHex: string;
  secondaryHex?: string;
}

export const RGB_THEMES: RgbThemeMeta[] = [
  { id: 'auto', labelTh: 'อัตโนมัติ (ตามค่าย CPU)', swatchHex: '#f59e0b', secondaryHex: '#38bdf8' },
  { id: 'amber', labelTh: 'Studio Amber (ทองอำพัน)', swatchHex: '#f59e0b' },
  { id: 'cyber_cyan', labelTh: 'Cyber Cyan (ฟ้าไซเบอร์)', swatchHex: '#38bdf8' },
  { id: 'emerald', labelTh: 'Matrix Emerald (เขียวมรกต)', swatchHex: '#10b981' },
  { id: 'crimson', labelTh: 'Crimson Red (แดงเพลิง)', swatchHex: '#ef4444' },
  { id: 'arctic', labelTh: 'Arctic White (ขาวไอซ์)', swatchHex: '#e2e8f0' },
  { id: 'rainbow', labelTh: 'ARGB Spectrum (ไล่สีรุ้ง)', swatchHex: '#a855f7', secondaryHex: '#38bdf8' },
];

export interface CaseFinishMeta {
  id: CaseFinishId;
  labelTh: string;
  subtitleTh: string;
  swatchHex: string;
  bodyHex: number;
  trimHex: number;
  interiorHex: number;
  glassBezelHex: number;
  glassTintHex: number;
  glassOpacitySoftware: number;
  roughness: number;
  metalness: number;
}

export const CASE_FINISHES: Record<CaseFinishId, CaseFinishMeta> = {
  obsidian: {
    id: 'obsidian',
    labelTh: 'Obsidian Matte',
    subtitleTh: 'ดำด้านอุตสาหกรรม (มาตรฐาน)',
    swatchHex: '#1c2230',
    bodyHex: 0x161a23,
    trimHex: 0x2a3140,
    interiorHex: 0x0d1017,
    glassBezelHex: 0x0b0d13,
    glassTintHex: 0xe2e8f0,
    glassOpacitySoftware: 0.18,
    roughness: 0.58,
    metalness: 0.42,
  },
  snow_white: {
    id: 'snow_white',
    labelTh: 'Snow White',
    subtitleTh: 'ขาวมุกมินิมอล Clean Build',
    swatchHex: '#e2e8f0',
    bodyHex: 0xdbe3ee,
    trimHex: 0x94a3b8,
    interiorHex: 0xcbd5e1,
    glassBezelHex: 0xe2e8f0,
    glassTintHex: 0xf8fafc,
    glassOpacitySoftware: 0.15,
    roughness: 0.36,
    metalness: 0.22,
  },
  titanium: {
    id: 'titanium',
    labelTh: 'Brushed Titanium',
    subtitleTh: 'เทาเงินอลูมิเนียมขัดลาย',
    swatchHex: '#64748b',
    bodyHex: 0x525d70,
    trimHex: 0x94a3b8,
    interiorHex: 0x293242,
    glassBezelHex: 0x1e2532,
    glassTintHex: 0xcbd5e1,
    glassOpacitySoftware: 0.18,
    roughness: 0.32,
    metalness: 0.78,
  },
  stealth: {
    id: 'stealth',
    labelTh: 'Stealth Blackout',
    subtitleTh: 'ดำสนิท + กระจกรมควันเข้ม',
    swatchHex: '#0a0c10',
    bodyHex: 0x090b10,
    trimHex: 0x171b24,
    interiorHex: 0x06080c,
    glassBezelHex: 0x050608,
    glassTintHex: 0x475569,
    glassOpacitySoftware: 0.26,
    roughness: 0.72,
    metalness: 0.32,
  },
};

export const CASE_FINISH_LIST: CaseFinishMeta[] = [
  CASE_FINISHES.obsidian,
  CASE_FINISHES.snow_white,
  CASE_FINISHES.titanium,
  CASE_FINISHES.stealth,
];

function hslToHex(h: number, s: number, l: number): number {
  const hue = ((h % 1) + 1) % 1;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue * 6) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 1 / 6) {
    r = c; g = x;
  } else if (hue < 2 / 6) {
    r = x; g = c;
  } else if (hue < 3 / 6) {
    g = c; b = x;
  } else if (hue < 4 / 6) {
    g = x; b = c;
  } else if (hue < 5 / 6) {
    r = x; b = c;
  } else {
    r = c; b = x;
  }
  const ri = Math.round((r + m) * 255);
  const gi = Math.round((g + m) * 255);
  const bi = Math.round((b + m) * 255);
  return (ri << 16) | (gi << 8) | bi;
}

export function resolveRgbHex(
  theme: RgbThemeId,
  cpuVendor: Vendor,
  elapsedSec: number
): number {
  switch (theme) {
    case 'auto':
      return cpuVendor === 'Intel' ? 0x38bdf8 : 0xf59e0b;
    case 'amber':
      return 0xf59e0b;
    case 'cyber_cyan':
      return 0x38bdf8;
    case 'emerald':
      return 0x10b981;
    case 'crimson':
      return 0xef4444;
    case 'arctic':
      return 0xe2e8f0;
    case 'rainbow':
      return hslToHex(elapsedSec * 0.14, 0.9, 0.56);
  }
}

export interface SavedBuildRecord {
  id: string;
  name: string;
  basePresetId: string;
  savedAtIso: string;
  totalPriceThb: number;
  cpuName: string;
  gpuName: string;
  componentIds: {
    cpu: string;
    motherboard: string;
    gpu: string;
    ram: string;
    ssd: string;
    psu: string;
    cooler: string;
    pcCase: string;
  };
  appearance: StudioAppearance;
}

export const SAVED_BUILDS_STORAGE_KEY = 'rigforge3d_saved_builds_v1';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function createSavedBuildRecord(
  name: string,
  basePresetId: string,
  components: BuildComponents,
  totalPriceThb: number,
  appearance: StudioAppearance,
  now: Date = new Date()
): SavedBuildRecord {
  const cleanName = name.trim() || `${basePresetId} Custom Rig`;
  return {
    id: `build-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    basePresetId,
    savedAtIso: now.toISOString(),
    totalPriceThb,
    cpuName: components.cpu.name,
    gpuName: components.gpu.name,
    componentIds: {
      cpu: components.cpu.id,
      motherboard: components.motherboard.id,
      gpu: components.gpu.id,
      ram: components.ram.id,
      ssd: components.ssd.id,
      psu: components.psu.id,
      cooler: components.cooler.id,
      pcCase: components.pcCase.id,
    },
    appearance: { ...appearance },
  };
}

export function resolveBuildComponentsFromIds(
  ids: SavedBuildRecord['componentIds']
): BuildComponents | null {
  const cpu = CPUS[ids.cpu] ?? Object.values(CPUS).find((c) => c.id === ids.cpu);
  const motherboard =
    MOTHERBOARDS[ids.motherboard] ??
    Object.values(MOTHERBOARDS).find((m) => m.id === ids.motherboard);
  const gpu = GPUS[ids.gpu] ?? Object.values(GPUS).find((g) => g.id === ids.gpu);
  const ram = RAMS[ids.ram] ?? Object.values(RAMS).find((r) => r.id === ids.ram);
  const ssd = SSDS[ids.ssd] ?? Object.values(SSDS).find((s) => s.id === ids.ssd);
  const psu = PSUS[ids.psu] ?? Object.values(PSUS).find((p) => p.id === ids.psu);
  const cooler =
    COOLERS[ids.cooler] ?? Object.values(COOLERS).find((c) => c.id === ids.cooler);
  const pcCase =
    CASES[ids.pcCase] ?? Object.values(CASES).find((c) => c.id === ids.pcCase);

  if (!cpu || !motherboard || !gpu || !ram || !ssd || !psu || !cooler || !pcCase) {
    return null;
  }

  return { cpu, motherboard, gpu, ram, ssd, psu, cooler, pcCase };
}

export function loadSavedBuildsFromStorage(storage: StorageLike | null): SavedBuildRecord[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SAVED_BUILDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedBuildRecord =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.basePresetId === 'string' &&
        item.componentIds &&
        typeof item.componentIds.cpu === 'string'
    );
  } catch {
    return [];
  }
}

export function persistSavedBuildsToStorage(
  storage: StorageLike | null,
  records: SavedBuildRecord[]
): void {
  if (!storage) return;
  try {
    storage.setItem(SAVED_BUILDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota failures gracefully
  }
}

export interface RigForgeExportV1 {
  schema: 'rigforge-3d-build-v1';
  exportedAtIso: string;
  quotationNo: string;
  buildName: string;
  basePresetId: string;
  totalPriceThb: number;
  appearance: StudioAppearance;
  componentIds: SavedBuildRecord['componentIds'];
  summary: {
    cpu: string;
    motherboard: string;
    gpu: string;
    ram: string;
    ssd: string;
    cooler: string;
    psu: string;
    pcCase: string;
    estimatedLoadW: number;
    recommendedPsuW: number;
    isCompatible: boolean;
  };
}

export function generateQuotationNumber(now: Date = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const suffix = String((now.getHours() * 100 + now.getMinutes()) * 13 + 1000).slice(-4);
  return `RF-${yyyy}${mm}${dd}-${suffix}`;
}

export function serializeBuildForExport(
  buildName: string,
  preset: BuildPreset,
  components: BuildComponents,
  report: CompatibilityReport,
  appearance: StudioAppearance,
  displayBudgetThb: number,
  now: Date = new Date()
): RigForgeExportV1 {
  return {
    schema: 'rigforge-3d-build-v1',
    exportedAtIso: now.toISOString(),
    quotationNo: generateQuotationNumber(now),
    buildName: buildName.trim() || `${preset.id} — ${preset.title}`,
    basePresetId: preset.id,
    totalPriceThb: displayBudgetThb,
    appearance: { ...appearance },
    componentIds: {
      cpu: components.cpu.id,
      motherboard: components.motherboard.id,
      gpu: components.gpu.id,
      ram: components.ram.id,
      ssd: components.ssd.id,
      psu: components.psu.id,
      cooler: components.cooler.id,
      pcCase: components.pcCase.id,
    },
    summary: {
      cpu: components.cpu.name,
      motherboard: components.motherboard.name,
      gpu: components.gpu.name,
      ram: components.ram.name,
      ssd: components.ssd.name,
      cooler: components.cooler.name,
      psu: components.psu.name,
      pcCase: components.pcCase.name,
      estimatedLoadW: report.estimatedLoadW,
      recommendedPsuW: report.recommendedPsuW,
      isCompatible: report.isCompatible,
    },
  };
}

export type ParseImportResult =
  | {
      ok: true;
      buildName: string;
      basePreset: BuildPreset;
      components: BuildComponents;
      appearance: StudioAppearance;
    }
  | {
      ok: false;
      errorTh: string;
    };

export function parseImportedBuildJson(rawText: string): ParseImportResult {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, errorTh: 'รูปแบบไฟล์ JSON ไม่ถูกต้อง' };
    }
    if (!parsed.componentIds || typeof parsed.componentIds !== 'object') {
      return { ok: false, errorTh: 'ไม่พบข้อมูลรายการอุปกรณ์ (componentIds) ในไฟล์นี้' };
    }

    const components = resolveBuildComponentsFromIds(parsed.componentIds);
    if (!components) {
      return {
        ok: false,
        errorTh: 'รหัสฮาร์ดแวร์บางชิ้นไม่ตรงกับฐานข้อมูล RigForge 3D',
      };
    }

    const basePreset =
      PRESET_BUILDS.find((p) => p.id === parsed.basePresetId) ?? PRESET_BUILDS[18];

    const rawApp = parsed.appearance ?? {};
    const rgbTheme: RgbThemeId = RGB_THEMES.some((t) => t.id === rawApp.rgbTheme)
      ? rawApp.rgbTheme
      : DEFAULT_APPEARANCE.rgbTheme;
    const caseFinish: CaseFinishId =
      typeof rawApp.caseFinish === 'string' && rawApp.caseFinish in CASE_FINISHES
        ? (rawApp.caseFinish as CaseFinishId)
        : DEFAULT_APPEARANCE.caseFinish;
    const rgbBrightness =
      typeof rawApp.rgbBrightness === 'number'
        ? Math.min(100, Math.max(0, Math.round(rawApp.rgbBrightness)))
        : DEFAULT_APPEARANCE.rgbBrightness;

    return {
      ok: true,
      buildName:
        typeof parsed.buildName === 'string' && parsed.buildName.trim()
          ? parsed.buildName.trim()
          : `${basePreset.id} (นำเข้า)`,
      basePreset,
      components,
      appearance: { rgbTheme, caseFinish, rgbBrightness },
    };
  } catch {
    return { ok: false, errorTh: 'ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบไฟล์อีกครั้ง' };
  }
}

export function formatQuotationSummaryText(
  buildName: string,
  preset: BuildPreset,
  components: BuildComponents,
  report: CompatibilityReport,
  displayBudgetThb: number,
  quotationNo: string
): string {
  const lines = [
    `=== ใบสรุปสเปคคอมพิวเตอร์ RIGFORGE 3D (${quotationNo}) ===`,
    `ชื่อชุดสเปค: ${buildName.trim() || `${preset.id} — ${preset.title}`}`,
    `--------------------------------------------------`,
    `• CPU: ${components.cpu.name} (${components.cpu.priceThb.toLocaleString('th-TH')} ฿)`,
    `• Mainboard: ${components.motherboard.name} (${components.motherboard.priceThb.toLocaleString('th-TH')} ฿)`,
    `• GPU: ${components.gpu.name} (${components.gpu.priceThb.toLocaleString('th-TH')} ฿)`,
    `• RAM: ${components.ram.name} (${components.ram.priceThb.toLocaleString('th-TH')} ฿)`,
    `• SSD: ${components.ssd.name} (${components.ssd.priceThb.toLocaleString('th-TH')} ฿)`,
    `• Cooler: ${components.cooler.name} (${components.cooler.priceThb.toLocaleString('th-TH')} ฿)`,
    `• PSU: ${components.psu.name} (${components.psu.priceThb.toLocaleString('th-TH')} ฿)`,
    `• Case: ${components.pcCase.name} (${components.pcCase.priceThb.toLocaleString('th-TH')} ฿)`,
    `--------------------------------------------------`,
    `งบประมาณรวมโดยประมาณ: ${displayBudgetThb.toLocaleString('th-TH')} บาท`,
    `กำลังไฟ Full Load: ~${report.estimatedLoadW}W (แนะนำ PSU ≥ ${report.recommendedPsuW}W)`,
    `ประมาณการเฟรมเรต: 1080p ~${preset.estimatedFps1080p} FPS | 2K ~${preset.estimatedFps2k} FPS | 4K ~${preset.estimatedFps4k} FPS`,
    `ผลตรวจความเข้ากันได้ 4 แกน: ${report.isCompatible ? 'ผ่านมาตรฐาน 100%' : `พบข้อขัดแย้ง ${report.errors.length} รายการ`}`,
  ];
  return lines.join('\n');
}
