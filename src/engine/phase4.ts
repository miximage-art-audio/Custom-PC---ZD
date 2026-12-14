import { BuildComponents, BuildPreset, Vendor } from '../types/pc';
import { CPUS, GPUS, PRESET_BUILDS, RAMS, SSDS } from '../data/presets';
import { evaluateCompatibility } from './compatibility';

export type WorkloadFocus = 'gaming' | 'creator_3d' | 'local_ai' | 'office_value';

export interface AutoBuildRecommendation {
  preset: BuildPreset;
  matchScore: number; // 0..100
  budgetDeltaThb: number;
  reasonTh: string;
  allocationPct: {
    gpu: number;
    cpu: number;
    memoryStorage: number;
    platformOther: number;
  };
}

export function computeBudgetAllocationPct(components: BuildComponents): {
  gpu: number;
  cpu: number;
  memoryStorage: number;
  platformOther: number;
} {
  const gpuPrice = components.gpu.priceThb;
  const cpuPrice = components.cpu.priceThb;
  const memStoragePrice = components.ram.priceThb + components.ssd.priceThb;
  const otherPrice =
    components.motherboard.priceThb +
    components.cooler.priceThb +
    components.psu.priceThb +
    components.pcCase.priceThb;
  const total = Math.max(1, gpuPrice + cpuPrice + memStoragePrice + otherPrice);

  const gpu = Math.round((gpuPrice / total) * 100);
  const cpu = Math.round((cpuPrice / total) * 100);
  const memoryStorage = Math.round((memStoragePrice / total) * 100);
  const platformOther = Math.max(0, 100 - gpu - cpu - memoryStorage);
  return { gpu, cpu, memoryStorage, platformOther };
}

export function recommendBuildsForProfile(params: {
  budgetThb: number;
  workload: WorkloadFocus;
  vendorPreference: 'ALL' | Vendor;
  limit?: number;
}): AutoBuildRecommendation[] {
  const { budgetThb, workload, vendorPreference, limit = 3 } = params;
  const pool =
    vendorPreference === 'ALL'
      ? PRESET_BUILDS
      : PRESET_BUILDS.filter((p) => p.vendor === vendorPreference);

  const scored = pool.map((preset) => {
    const budgetDelta = preset.targetBudgetThb - budgetThb;
    const absRatio = Math.abs(budgetDelta) / Math.max(12000, budgetThb);
    // Slight preference for staying within or very close to budget
    const overBudgetPenalty = budgetDelta > 4000 ? 8 : 0;
    const budgetScore = Math.max(0, 62 - absRatio * 75 - overBudgetPenalty);

    let workloadScore = 0;
    let reasonTh = '';
    const c = preset.components;

    if (workload === 'gaming') {
      workloadScore =
        Math.min(26, (preset.estimatedFps2k / 240) * 26) +
        (c.gpu.tier >= 3 ? 8 : c.gpu.tier * 2) +
        (c.cpu.name.includes('X3D') ? 6 : 0);
      reasonTh = `เน้นพลังการ์ดจอ ${c.gpu.name} (${c.gpu.vramGb}GB) ทำเฟรมเรต 2K ~${preset.estimatedFps2k} FPS`;
    } else if (workload === 'creator_3d') {
      workloadScore =
        c.cpu.tier * 4.5 +
        (c.ram.capacityGb >= 64 ? 12 : c.ram.capacityGb >= 32 ? 8 : 3) +
        (c.ssd.pcieGen >= 5 ? 6 : c.ssd.capacityGb >= 2000 ? 4 : 1);
      reasonTh = `ซีพียู ${c.cpu.coresLabel} + แรม ${c.ram.capacityGb}GB + SSD ${Math.round(c.ssd.capacityGb / 1000)}TB ลื่นไหลงานตัดต่อ/3D`;
    } else if (workload === 'local_ai') {
      workloadScore =
        Math.min(24, c.gpu.vramGb * 0.95) +
        (c.ram.capacityGb >= 64 ? 10 : c.ram.capacityGb >= 32 ? 6 : 1) +
        (preset.useCaseTags.some((t) => /AI|LLM/i.test(t)) ? 6 : 0);
      reasonTh = `VRAM การ์ดจอ ${c.gpu.vramGb}GB + แรมระบบ ${c.ram.capacityGb}GB เหมาะสำหรับ Local LLM & AI Inference`;
    } else {
      // office_value
      const valueRatio = preset.targetBudgetThb <= 32000 ? 28 : Math.max(4, 28 - (preset.targetBudgetThb - 32000) / 4000);
      workloadScore = valueRatio + (c.ram.generation === 'DDR4' ? 8 : 5);
      reasonTh = `คุ้มค่าประหยัดงบ ใช้ ${c.cpu.name} รองรับงานเอกสาร มัลติทาสกิ้ง และเกมออนไลน์`;
    }

    const matchScore = Math.max(15, Math.min(99, Math.round(budgetScore + workloadScore)));
    return {
      preset,
      matchScore,
      budgetDeltaThb: budgetDelta,
      reasonTh,
      allocationPct: computeBudgetAllocationPct(preset.components),
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);
  return scored.slice(0, limit);
}

export interface GameBenchmarkRow {
  id: string;
  title: string;
  categoryTh: string;
  fps1080p: number;
  fps2k: number;
  fps4k: number;
}

export interface CreatorAiBenchmark {
  blenderScore: number;
  premiere4kRealtimeLabelTh: string;
  maxLocalLlmLabelTh: string;
  estimatedTokensPerSec: number;
}

export function estimateRealWorldBenchmarks(
  preset: BuildPreset,
  components: BuildComponents,
  enableUpscaling: boolean
): {
  games: GameBenchmarkRow[];
  creatorAi: CreatorAiBenchmark;
} {
  // Scale factor if user swapped GPU/CPU away from the base preset
  const gpuScale =
    preset.components.gpu.tier > 0
      ? Math.max(0.45, Math.min(2.2, (components.gpu.tier + 0.5) / (preset.components.gpu.tier + 0.5)))
      : components.gpu.tier > 0
        ? 1.75
        : 1;
  const upscaleMul = enableUpscaling ? (components.gpu.tier >= 3 ? 1.48 : 1.28) : 1.0;

  const base1080 = Math.round(preset.estimatedFps1080p * gpuScale * upscaleMul);
  const base2k = Math.round(preset.estimatedFps2k * gpuScale * upscaleMul);
  const base4k = Math.round(preset.estimatedFps4k * gpuScale * upscaleMul);

  const games: GameBenchmarkRow[] = [
    {
      id: 'cyberpunk',
      title: 'Cyberpunk 2077 (High / RT)',
      categoryTh: 'AAA Ray Tracing',
      fps1080p: Math.max(18, Math.round(base1080 * 0.62)),
      fps2k: Math.max(14, Math.round(base2k * 0.58)),
      fps4k: Math.max(9, Math.round(base4k * 0.52)),
    },
    {
      id: 'wukong',
      title: 'Black Myth: Wukong',
      categoryTh: 'Unreal Engine 5',
      fps1080p: Math.max(20, Math.round(base1080 * 0.68)),
      fps2k: Math.max(15, Math.round(base2k * 0.64)),
      fps4k: Math.max(10, Math.round(base4k * 0.58)),
    },
    {
      id: 'mhwilds',
      title: 'Monster Hunter Wilds',
      categoryTh: 'Open World Action',
      fps1080p: Math.max(22, Math.round(base1080 * 0.74)),
      fps2k: Math.max(16, Math.round(base2k * 0.70)),
      fps4k: Math.max(12, Math.round(base4k * 0.64)),
    },
    {
      id: 'gtav',
      title: 'GTA V Enhanced / AAA',
      categoryTh: 'Open World',
      fps1080p: Math.max(35, Math.round(base1080 * 1.08)),
      fps2k: Math.max(25, Math.round(base2k * 1.04)),
      fps4k: Math.max(18, Math.round(base4k * 0.96)),
    },
    {
      id: 'valorant',
      title: 'Valorant / CS2 (Competitive)',
      categoryTh: 'Esports High-Hz',
      fps1080p: Math.max(85, Math.round(base1080 * 1.85 + components.cpu.tier * 28)),
      fps2k: Math.max(70, Math.round(base2k * 1.72 + components.cpu.tier * 22)),
      fps4k: Math.max(50, Math.round(base4k * 1.55 + components.cpu.tier * 16)),
    },
  ];

  const vram = components.gpu.vramGb;
  const blenderScore = Math.round(
    components.gpu.tier * 1450 + vram * 120 + components.cpu.tier * 320
  );

  const premiere4kRealtimeLabelTh =
    components.gpu.tier >= 4 && components.ram.capacityGb >= 32
      ? '4K 60fps Multi-cam ลื่นไหลเต็มระบบ'
      : components.gpu.tier >= 2 && components.ram.capacityGb >= 32
        ? '4K Timeline ตัดต่อและเรนเดอร์ไว'
        : components.ram.capacityGb >= 16
          ? '1080p / 4K Proxy ใช้งานได้ดี'
          : 'เหมาะกับงานตัดต่อ 1080p พื้นฐาน';

  let maxLocalLlmLabelTh = 'รันโมเดลเล็ก 3B–7B (CPU/RAM)';
  let estimatedTokensPerSec = 14;
  if (vram >= 32) {
    maxLocalLlmLabelTh = 'รัน Local LLM 32B–70B (4-bit) บน VRAM เต็มสปีด';
    estimatedTokensPerSec = 58;
  } else if (vram >= 16) {
    maxLocalLlmLabelTh = 'รัน Local LLM 14B–24B (Q4/Q6) + Flux Image Gen';
    estimatedTokensPerSec = 74;
  } else if (vram >= 12) {
    maxLocalLlmLabelTh = 'รัน Local LLM 8B–14B (Q4) ลื่นไหล';
    estimatedTokensPerSec = 52;
  } else if (vram >= 8) {
    maxLocalLlmLabelTh = 'รัน Local LLM 7B–8B (Q4)';
    estimatedTokensPerSec = 36;
  }

  return {
    games,
    creatorAi: {
      blenderScore,
      premiere4kRealtimeLabelTh,
      maxLocalLlmLabelTh,
      estimatedTokensPerSec,
    },
  };
}

export interface UpgradeSuggestion<K extends keyof BuildComponents = keyof BuildComponents> {
  id: string;
  partKey: K;
  nextValue: BuildComponents[K];
  titleTh: string;
  impactTh: string;
  costDeltaThb: number;
}

/**
 * Finds safe, 100% compatible single-part upgrades for the current rig
 * verified directly against the 4-axis compatibility engine!
 */
export function findSafeUpgradeSuggestions(
  components: BuildComponents,
  maxDeltaBudgetThb = 35000
): UpgradeSuggestion[] {
  const suggestions: UpgradeSuggestion[] = [];

  // 1. Best compatible GPU upgrade
  const gpuCandidates = Object.values(GPUS)
    .filter(
      (g) =>
        g.id !== components.gpu.id &&
        g.priceThb > components.gpu.priceThb &&
        g.priceThb - components.gpu.priceThb <= maxDeltaBudgetThb &&
        g.tier >= components.gpu.tier
    )
    .sort((a, b) => a.priceThb - b.priceThb);

  for (const g of gpuCandidates) {
    const testReport = evaluateCompatibility({ ...components, gpu: g }, new Set());
    if (testReport.isCompatible) {
      const vramGain = g.vramGb - components.gpu.vramGb;
      suggestions.push({
        id: `upg-gpu-${g.id}`,
        partKey: 'gpu',
        nextValue: g,
        titleTh: `อัปเกรดการ์ดจอเป็น ${g.name}`,
        impactTh:
          vramGain > 0
            ? `เพิ่ม VRAM +${vramGain}GB และยกระดับเฟรมเรตเกม/งาน AI โดยไม่ต้องเปลี่ยน PSU หรือเคส`
            : 'ยกระดับเฟรมเรต 2K/4K ผ่านเกณฑ์ PSU และขนาดเคสปัจจุบัน 100%',
        costDeltaThb: g.priceThb - components.gpu.priceThb,
      });
      break;
    }
  }

  // 2. Best compatible CPU upgrade on the same socket
  const cpuCandidates = Object.values(CPUS)
    .filter(
      (c) =>
        c.id !== components.cpu.id &&
        c.socket === components.motherboard.socket &&
        c.priceThb > components.cpu.priceThb &&
        c.priceThb - components.cpu.priceThb <= maxDeltaBudgetThb
    )
    .sort((a, b) => a.priceThb - b.priceThb);

  for (const c of cpuCandidates) {
    const testReport = evaluateCompatibility({ ...components, cpu: c }, new Set());
    if (testReport.isCompatible) {
      suggestions.push({
        id: `upg-cpu-${c.id}`,
        partKey: 'cpu',
        nextValue: c,
        titleTh: `อัปเกรดซีพียูเป็น ${c.name}`,
        impactTh: `เพิ่มพลังประมวลผล (${c.coresLabel}) บนเมนบอร์ด ${components.motherboard.chipset} เดิมได้ทันที`,
        costDeltaThb: c.priceThb - components.cpu.priceThb,
      });
      break;
    }
  }

  // 3. Best compatible RAM upgrade (prefer 2-stick Dual-Channel kits for DDR5 stability)
  const ramCandidates = Object.values(RAMS)
    .filter(
      (r) =>
        r.id !== components.ram.id &&
        r.generation === components.motherboard.ramGeneration &&
        r.capacityGb > components.ram.capacityGb &&
        r.priceThb - components.ram.priceThb <= maxDeltaBudgetThb
    )
    .sort((a, b) => (a.sticks - b.sticks) || (a.priceThb - b.priceThb));

  for (const r of ramCandidates) {
    const testReport = evaluateCompatibility({ ...components, ram: r }, new Set());
    if (testReport.isCompatible) {
      suggestions.push({
        id: `upg-ram-${r.id}`,
        partKey: 'ram',
        nextValue: r,
        titleTh: `เพิ่มหน่วยความจำเป็น ${r.name}`,
        impactTh: `ขยายความจุจาก ${components.ram.capacityGb}GB → ${r.capacityGb}GB (${r.generation}) สำหรับงานมัลติทาสกิ้งและ AI`,
        costDeltaThb: r.priceThb - components.ram.priceThb,
      });
      break;
    }
  }

  // 4. Best compatible SSD upgrade (higher capacity or PCIe Gen)
  const ssdCandidates = Object.values(SSDS)
    .filter(
      (s) =>
        s.id !== components.ssd.id &&
        (s.capacityGb > components.ssd.capacityGb || s.pcieGen > components.ssd.pcieGen) &&
        s.priceThb > components.ssd.priceThb &&
        s.priceThb - components.ssd.priceThb <= maxDeltaBudgetThb
    )
    .sort((a, b) => a.priceThb - b.priceThb);

  if (ssdCandidates[0]) {
    const s = ssdCandidates[0];
    suggestions.push({
      id: `upg-ssd-${s.id}`,
      partKey: 'ssd',
      nextValue: s,
      titleTh: `อัปเกรดสตอเรจเป็น ${s.name}`,
      impactTh: `ความเร็วอ่านสูงสุด ${s.readSpeedMb.toLocaleString('th-TH')} MB/s (PCIe Gen ${s.pcieGen})`,
      costDeltaThb: s.priceThb - components.ssd.priceThb,
    });
  }

  return suggestions;
}
