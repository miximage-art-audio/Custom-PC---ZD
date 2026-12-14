import { BuildComponents, BuildPreset, PartId, PowerState } from '../types/pc';
import { calculateEstimatedLoadWattage, calculateTotalPriceThb } from './compatibility';

export interface AssemblyStep {
  stepNumber: number;
  partId: PartId;
  titleTh: string;
  instructionTh: string;
  engineeringTipTh: string;
}

/**
 * Authentic real-world PC building installation sequence (8 steps)
 */
export const ASSEMBLY_STEPS: AssemblyStep[] = [
  {
    stepNumber: 1,
    partId: 'motherboard',
    titleTh: 'ติดตั้งเมนบอร์ด (Motherboard)',
    instructionTh: 'วางเมนบอร์ดลงบนน็อต Standoff ให้ตรงกับแผง Rear I/O ด้านหลังเคส',
    engineeringTipTh: 'ตรวจสอบว่าเคสมีขนาดรองรับ ATX / mATX ตรงกับเมนบอร์ด และขันน็อตมุมทแยงให้แน่นพอดี',
  },
  {
    stepNumber: 2,
    partId: 'cpu',
    titleTh: 'วางซีพียูลงซ็อกเก็ต (CPU)',
    instructionTh: 'จัดมุมสามเหลี่ยมสีทอง (Pin-1) ให้ตรงกับมาร์กบนซ็อกเก็ตแล้ววางลงเบาๆ',
    engineeringTipTh: 'ห้ามออกแรงกดขาซ็อกเก็ต LGA1851/AM5 เพราะขาเข็มบนเมนบอร์ดบอบบางมาก',
  },
  {
    stepNumber: 3,
    partId: 'ssd',
    titleTh: 'ติดตั้งเอสเอสดี M.2 NVMe (SSD)',
    instructionTh: 'เสียบ M.2 SSD ทำมุม 30° เข้าสล็อต PCIe หลักใกล้ซีพียูแล้วล็อกตัวหนีบ',
    engineeringTipTh: 'หากใช้ SSD PCIe 5.0 (14,000 MB/s) ควรลอกแผ่นฟิล์ม Thermal Pad ใต้ซิงก์ออกก่อนประกบ',
  },
  {
    stepNumber: 4,
    partId: 'ram',
    titleTh: 'เสียบหน่วยความจำ (RAM)',
    instructionTh: 'กดแถวแรมลงสล็อต Dual-Channel (ช่อง A2 และ B2) จนตัวล็อกดังคลิก',
    engineeringTipTh: 'DDR5 แนะนำใส่ 2 แถวเพื่อเสถียรภาพ EXPO/XMP สูงสุด และหลีกเลี่ยงอาการความเร็วบัสดรอป',
  },
  {
    stepNumber: 5,
    partId: 'cooler',
    titleTh: 'ติดตั้งชุดระบายความร้อน (CPU Cooler)',
    instructionTh: 'ประกบหน้าสัมผัสซิงก์ลมหรือปั๊มน้ำ AIO เข้ากับหน้ากระดองซีพียู',
    engineeringTipTh: 'ขันสกรูยึดปั๊มแบบกากบาททีละนิดเพื่อให้ซิลิโคนกระจายตัวสม่ำเสมอทั่วหน้ากระดอง',
  },
  {
    stepNumber: 6,
    partId: 'psu',
    titleTh: 'ติดตั้งพาวเวอร์ซัพพลาย (PSU)',
    instructionTh: 'สอด PSU เข้าช่องด้านล่างเคส โดยหันพัดลมดูดอากาศเย็นจากช่องตะแกรงใต้เคส',
    engineeringTipTh: 'การ์ดจอ RTX 5070 ขึ้นไปควรเดินสายไฟ 12V-2x6 (ATX 3.1) แบบเส้นตรงไม่หักงอใกล้หัวปลั๊ก',
  },
  {
    stepNumber: 7,
    partId: 'gpu',
    titleTh: 'เสียบการ์ดจอเข้าสล็อต PCIe x16 (GPU)',
    instructionTh: 'เสียบการ์ดจอลงสล็อต PCIe เสริมเหล็กช่องบนสุดแล้วล็อกน็อตยึดด้านหลังเคส',
    engineeringTipTh: 'ตรวจสอบระยะห่างด้านหน้าเคสและเสียบสายไฟเลี้ยงการ์ดจอให้สุดจนไม่เห็นรอยต่อ',
  },
  {
    stepNumber: 8,
    partId: 'glass_panel',
    titleTh: 'ปิดกระจกข้าง Tempered Glass',
    instructionTh: 'วางกระจกข้างให้ลงล็อกขอบเคสแล้วขันน็อต Thumbscrews ทั้ง 4 มุมให้เรียบร้อย',
    engineeringTipTh: 'เมื่อปิดกระจกครบทุกชิ้น ระบบทางเดินลม (Positive Airflow) จะทำงานได้เต็มประสิทธิภาพ',
  },
];

export function getNextAssemblyStep(detachedParts: ReadonlySet<PartId>): AssemblyStep | null {
  for (const step of ASSEMBLY_STEPS) {
    if (detachedParts.has(step.partId)) {
      return step;
    }
  }
  return null;
}

export function getAssemblyProgress(detachedParts: ReadonlySet<PartId>): {
  installedCount: number;
  totalSteps: number;
  percent: number;
  isComplete: boolean;
} {
  const totalSteps = ASSEMBLY_STEPS.length;
  const installedCount = ASSEMBLY_STEPS.filter((s) => !detachedParts.has(s.partId)).length;
  return {
    installedCount,
    totalSteps,
    percent: Math.round((installedCount / totalSteps) * 100),
    isComplete: installedCount === totalSteps,
  };
}

export interface ThermalProfile {
  cpuTempC: number;
  gpuTempC: number;
  caseAmbientC: number;
  intakeCfm: number;
  exhaustCfm: number;
  pressureLabelTh: string;
  noiseDba: number;
  airflowSpeedFactor: number; // 0.35 (idle/preview) to 1.45 (heavy load)
  thermalIntensity: number; // 0..1 heat coloration intensity
}

export function estimateThermalProfile(
  components: BuildComponents,
  powerState: PowerState
): ThermalProfile {
  const isAtx = components.pcCase.formFactor === 'ATX';
  const intakeFans = isAtx ? 3 : 2;
  const topExhaustFans =
    components.cooler.type === 'aio_360'
      ? 3
      : components.cooler.type === 'aio_240'
        ? 2
        : 0;
  const rearExhaustFans = 1;

  const isRunning = powerState === 'running';
  const isBooting = powerState === 'booting';
  const loadMul = isRunning ? 1.0 : isBooting ? 0.55 : 0.25;

  const baseFanCfm = isRunning ? 52 : isBooting ? 34 : 20;
  const intakeCfm = Math.round(intakeFans * baseFanCfm * (components.pcCase.showcaseGlass ? 0.92 : 1.05));
  const exhaustCfm = Math.round((rearExhaustFans + topExhaustFans * 0.78) * baseFanCfm);

  const pressureLabelTh =
    intakeCfm > exhaustCfm + 10
      ? 'แรงดันบวก (Positive Pressure · กันฝุ่นดี)'
      : Math.abs(intakeCfm - exhaustCfm) <= 10
        ? 'แรงดันสมดุล (Balanced Airflow)'
        : 'แรงดันลบ (Negative Pressure · ระบายร้อนไว)';

  // Cooler thermal resistance (C per Watt approximation)
  const coolerEfficiency: Record<BuildComponents['cooler']['type'], number> = {
    stock: 0.48,
    air_single: 0.34,
    air_dual: 0.25,
    aio_240: 0.24,
    aio_360: 0.19,
  };

  const ambientBase = 27; // Typical Thai air-conditioned room
  const totalHeatW = components.cpu.tdpW + components.gpu.tdpW;
  const caseRise = (totalHeatW / Math.max(80, intakeCfm + exhaustCfm)) * 6.5 * loadMul;
  const caseAmbientC = Math.round(ambientBase + caseRise);

  const cpuTempC = Math.round(
    Math.min(
      95,
      caseAmbientC + components.cpu.tdpW * coolerEfficiency[components.cooler.type] * loadMul
    )
  );

  const gpuThermalFactor =
    components.gpu.visualTier === 'waterforce'
      ? 0.068
      : components.gpu.visualTier === 'flagship'
        ? 0.095
        : components.gpu.visualTier === 'onboard'
          ? 0.05
          : 0.125;

  const gpuTempC = Math.round(
    Math.min(89, caseAmbientC + Math.max(35, components.gpu.tdpW) * gpuThermalFactor * loadMul)
  );

  const noiseDba = Math.round(
    (isRunning ? 29 : isBooting ? 26 : 20) +
      (totalHeatW / 120) * (components.cooler.type === 'aio_360' ? 1.8 : 2.6) * loadMul
  );

  const airflowSpeedFactor = isRunning
    ? Math.min(1.5, 0.85 + totalHeatW / 700)
    : isBooting
      ? 0.72
      : 0.45;

  const thermalIntensity = Math.min(1, Math.max(0.2, (totalHeatW / 550) * (isRunning ? 1 : 0.55)));

  return {
    cpuTempC,
    gpuTempC,
    caseAmbientC,
    intakeCfm,
    exhaustCfm,
    pressureLabelTh,
    noiseDba,
    airflowSpeedFactor,
    thermalIntensity,
  };
}

export interface BuildComparisonResult {
  priceDiffThb: number;
  fps1080pDiff: number;
  fps2kDiff: number;
  fps4kDiff: number;
  fps2kPercentDiff: number;
  wattageDiff: number;
  vramDiffGb: number;
  ramDiffGb: number;
  leftLoadW: number;
  rightLoadW: number;
  leftPriceThb: number;
  rightPriceThb: number;
}

export function compareBuilds(
  left: {
    components: BuildComponents;
    budgetThb?: number;
    estimatedFps1080p: number;
    estimatedFps2k: number;
    estimatedFps4k: number;
  },
  right: BuildPreset
): BuildComparisonResult {
  const leftPriceThb = left.budgetThb ?? calculateTotalPriceThb(left.components);
  const rightPriceThb = right.targetBudgetThb;
  const leftLoadW = calculateEstimatedLoadWattage(
    left.components.cpu.tdpW,
    left.components.gpu.tdpW
  );
  const rightLoadW = calculateEstimatedLoadWattage(
    right.components.cpu.tdpW,
    right.components.gpu.tdpW
  );

  const fps2kDiff = right.estimatedFps2k - left.estimatedFps2k;
  const fps2kPercentDiff =
    left.estimatedFps2k > 0 ? Math.round((fps2kDiff / left.estimatedFps2k) * 100) : 0;

  return {
    priceDiffThb: rightPriceThb - leftPriceThb,
    fps1080pDiff: right.estimatedFps1080p - left.estimatedFps1080p,
    fps2kDiff,
    fps4kDiff: right.estimatedFps4k - left.estimatedFps4k,
    fps2kPercentDiff,
    wattageDiff: rightLoadW - leftLoadW,
    vramDiffGb: right.components.gpu.vramGb - left.components.gpu.vramGb,
    ramDiffGb: right.components.ram.capacityGb - left.components.ram.capacityGb,
    leftLoadW,
    rightLoadW,
    leftPriceThb,
    rightPriceThb,
  };
}
