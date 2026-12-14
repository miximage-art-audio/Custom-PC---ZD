import {
  BudgetAllocationGuide,
  BuildComponents,
  BuildPreset,
  CompatibilityIssue,
  CompatibilityReport,
  PartId,
  PostLedCode,
  Vendor,
} from '../types/pc';

/**
 * Formula from specification Section 1:
 * Recommended PSU (W) = (CPU TDP + GPU TDP) * 1.35 + 100W
 */
export function calculateRecommendedPsuWattage(cpuTdpW: number, gpuTdpW: number): number {
  return Math.ceil((cpuTdpW + gpuTdpW) * 1.35 + 100);
}

export function calculateEstimatedLoadWattage(cpuTdpW: number, gpuTdpW: number): number {
  // Base motherboard + RAM + NVMe + fans (~65W) plus real gaming/workstation load
  return Math.round(cpuTdpW + gpuTdpW + 65);
}

export function calculateTotalPriceThb(components: BuildComponents): number {
  return (
    components.cpu.priceThb +
    components.motherboard.priceThb +
    components.gpu.priceThb +
    components.ram.priceThb +
    components.ssd.priceThb +
    components.psu.priceThb +
    components.cooler.priceThb +
    components.pcCase.priceThb
  );
}

export function getBudgetAllocationGuide(budgetThb: number): BudgetAllocationGuide {
  if (budgetThb <= 28000) {
    return {
      tierNameTh: 'งบประหยัด (10K–28K)',
      strategyTh: 'เน้นแพลตฟอร์ม DDR4 (AM4 / LGA 1700) หลบราคาแรม DDR5 เทงบไปที่การ์ดจอแยกหรือ APU',
      gpuSharePct: '30–45% (หรือ Onboard APU)',
      cpuSharePct: '18–30%',
      recommendedPlatform: 'AM4 / LGA 1700 (DDR4)',
    };
  }
  if (budgetThb <= 100000) {
    return {
      tierNameTh: 'งบเล่นเกมและทำงาน (30K–100K)',
      strategyTh: 'จัดสรรงบให้ GPU 38–48% + CPU 15–20% และบังคับแรม Dual-Channel อย่างน้อย 16GB–32GB',
      gpuSharePct: '38–48%',
      cpuSharePct: '15–20%',
      recommendedPlatform: 'AM5 / LGA 1851 (DDR5)',
    };
  }
  return {
    tierNameTh: 'งบไฮเอนด์ / เวิร์กสเตชัน (110K–200K)',
    strategyTh: 'ปลดล็อกแรม DDR5 64GB, SSD PCIe Gen 4/5 ความจุ 2TB+ และการ์ดจอ VRAM 16GB ขึ้นไป',
    gpuSharePct: '35–45%',
    cpuSharePct: '14–18%',
    recommendedPlatform: 'AM5 X870E / LGA 1851 Z890 (DDR5 64GB+)',
  };
}

export function findBestPresetForBudget(
  presets: BuildPreset[],
  budgetThb: number,
  vendor?: Vendor | 'ALL'
): BuildPreset {
  const pool =
    vendor && vendor !== 'ALL'
      ? presets.filter((p) => p.vendor === vendor)
      : presets;
  const candidates = pool.length > 0 ? pool : presets;

  return candidates.reduce((best, curr) => {
    const bestDiff = Math.abs(best.targetBudgetThb - budgetThb);
    const currDiff = Math.abs(curr.targetBudgetThb - budgetThb);
    return currDiff < bestDiff ? curr : best;
  }, candidates[0]);
}

/**
 * Core 4-Axis PC Builder Compatibility Engine + Assembly POST Check
 */
export function evaluateCompatibility(
  components: BuildComponents,
  detachedParts: ReadonlySet<PartId> = new Set()
): CompatibilityReport {
  const errors: CompatibilityIssue[] = [];
  const warnings: CompatibilityIssue[] = [];

  const { cpu, motherboard, gpu, ram, psu, cooler, pcCase } = components;

  // --- AXIS 1: Socket & Memory Lock ---
  if (cpu.socket !== motherboard.socket) {
    errors.push({
      id: 'socket-mismatch',
      axis: 'platform',
      severity: 'error',
      titleTh: 'ซ็อกเก็ตซีพียูไม่ตรงกับเมนบอร์ด',
      detailTh: `${cpu.name} ใช้ซ็อกเก็ต ${cpu.socket} แต่เมนบอร์ด ${motherboard.name} เป็นซ็อกเก็ต ${motherboard.socket}`,
      affectedPart: 'cpu',
    });
  }

  if (motherboard.ramGeneration !== ram.generation) {
    errors.push({
      id: 'ram-generation-mismatch',
      axis: 'platform',
      severity: 'error',
      titleTh: 'มาตรฐานแรมไม่รองรับเมนบอร์ด',
      detailTh: `เมนบอร์ด ${motherboard.name} รองรับเฉพาะ ${motherboard.ramGeneration} แต่เลือกแรม ${ram.generation}`,
      affectedPart: 'ram',
    });
  }

  if ((cpu.socket === 'LGA1851' || cpu.socket === 'AM5') && ram.generation !== 'DDR5') {
    errors.push({
      id: 'platform-ddr5-lock',
      axis: 'platform',
      severity: 'error',
      titleTh: `แพลตฟอร์ม ${cpu.socket} บังคับใช้แรม DDR5 เท่านั้น`,
      detailTh: `ซีพียู ${cpu.name} ไม่รองรับแรม ${ram.generation}`,
      affectedPart: 'ram',
    });
  }

  if (cpu.socket === 'AM4' && ram.generation !== 'DDR4') {
    errors.push({
      id: 'am4-ddr4-lock',
      axis: 'platform',
      severity: 'error',
      titleTh: 'แพลตฟอร์ม AM4 รองรับเฉพาะแรม DDR4',
      detailTh: `ซีพียู ${cpu.name} ใช้ได้กับแรม DDR4 เท่านั้น`,
      affectedPart: 'ram',
    });
  }

  // --- AXIS 2: Power & ATX 3.1 (12V-2x6) Rule ---
  const recommendedPsuW = calculateRecommendedPsuWattage(cpu.tdpW, gpu.tdpW);
  const estimatedLoadW = calculateEstimatedLoadWattage(cpu.tdpW, gpu.tdpW);
  const psuHeadroomW = psu.wattage - recommendedPsuW;

  if (psu.wattage < recommendedPsuW) {
    errors.push({
      id: 'psu-insufficient-wattage',
      axis: 'power',
      severity: 'error',
      titleTh: 'กำลังไฟ PSU ต่ำกว่าค่าแนะนำขั้นต่ำ',
      detailTh: `ระบบต้องการ PSU อย่างน้อย ${recommendedPsuW}W (สูตร (${cpu.tdpW}+${gpu.tdpW})×1.35+100) แต่เลือก ${psu.wattage}W`,
      affectedPart: 'psu',
    });
  }

  if (gpu.requires12v2x6 && !psu.has12v2x6) {
    errors.push({
      id: 'psu-missing-12v2x6',
      axis: 'power',
      severity: 'error',
      titleTh: 'ต้องใช้ PSU มาตรฐาน ATX 3.0 / 3.1 (12V-2x6)',
      detailTh: `${gpu.name} บังคับใช้หัวต่อไฟ 12V-2x6 (16-Pin) โดยตรงเพื่อความปลอดภัยขณะไฟพีค`,
      affectedPart: 'psu',
    });
  }

  // --- AXIS 3: Thermal & Physical Clearance ---
  if (!cpu.coolerIncluded && cooler.type === 'stock') {
    errors.push({
      id: 'cooler-mandatory',
      axis: 'thermal_clearance',
      severity: 'error',
      titleTh: 'ซีพียูรหัส K/KF/X/X3D ไม่แถมพัดลมในกล่อง',
      detailTh: `${cpu.name} จำเป็นต้องเลือกซิงก์ลมหรือชุดน้ำปิด (AIO) แยกก่อนประกอบ`,
      affectedPart: 'cooler',
    });
  } else if (cpu.tdpW > cooler.maxTdpW) {
    warnings.push({
      id: 'cooler-thermal-headroom',
      axis: 'thermal_clearance',
      severity: 'warning',
      titleTh: 'ชุดระบายความร้อนอาจรับความร้อนพีคไม่ไหว',
      detailTh: `${cpu.name} (TDP ${cpu.tdpW}W) ควรใช้ซิงก์ลมคู่หรือชุดน้ำปิด AIO 240/360mm`,
      affectedPart: 'cooler',
    });
  }

  if (gpu.lengthMm > 0 && gpu.lengthMm > pcCase.maxGpuLengthMm) {
    errors.push({
      id: 'gpu-length-clearance',
      axis: 'thermal_clearance',
      severity: 'error',
      titleTh: 'การ์ดจอยาวเกินความจุภายในเคส',
      detailTh: `${gpu.name} ยาว ${gpu.lengthMm} มม. เกินระยะสูงสุดของเคส ${pcCase.name} (${pcCase.maxGpuLengthMm} มม.)`,
      affectedPart: 'gpu',
    });
  }

  if (motherboard.formFactor === 'ATX' && pcCase.formFactor === 'mATX') {
    errors.push({
      id: 'mobo-case-formfactor',
      axis: 'thermal_clearance',
      severity: 'error',
      titleTh: 'เมนบอร์ดขนาด ATX ใส่เคส Micro-ATX ไม่ได้',
      detailTh: `${motherboard.name} (ATX) ต้องใช้คู่กับเคสขนาด ATX Mid-Tower ขึ้นไป`,
      affectedPart: 'motherboard',
    });
  }

  if (cooler.type === 'aio_360' && !pcCase.supports360Aio) {
    errors.push({
      id: 'aio-360-clearance',
      axis: 'thermal_clearance',
      severity: 'error',
      titleTh: 'เคสไม่รองรับหม้อน้ำ AIO 360mm',
      detailTh: `เคส ${pcCase.name} ไม่สามารถติดตั้งชุดน้ำปิด 3 ตอน (360mm) ได้`,
      affectedPart: 'cooler',
    });
  }

  // --- AXIS 4: Smart Bottleneck & Memory Warnings ---
  if (cpu.tier <= 1 && gpu.tier >= 4) {
    warnings.push({
      id: 'cpu-bottleneck',
      axis: 'bottleneck',
      severity: 'warning',
      titleTh: 'แจ้งเตือนคอขวดซีพียู (Smart Bottleneck)',
      detailTh: `ซีพียูระดับเริ่มต้น (${cpu.name}) อาจขับพลังการ์ดจอระดับสูง (${gpu.name}) ได้ไม่เต็มประสิทธิภาพ`,
      affectedPart: 'cpu',
    });
  }

  if (gpu.visualTier === 'onboard' && !cpu.hasIntegratedGpu) {
    errors.push({
      id: 'no-display-output',
      axis: 'platform',
      severity: 'error',
      titleTh: 'ไม่มีชิปกราฟิกสำหรับแสดงผลภาพ',
      detailTh: `${cpu.name} ไม่มีกราฟิกในตัว (รหัส F/KF) จำเป็นต้องติดตั้งการ์ดจอแยก`,
      affectedPart: 'gpu',
    });
  }

  if (ram.generation === 'DDR5' && ram.sticks === 4) {
    warnings.push({
      id: 'ddr5-4dimm-warning',
      axis: 'bottleneck',
      severity: 'warning',
      titleTh: 'ใส่แรม DDR5 4 แถว อาจลดความเร็วบัส EXPO/XMP',
      detailTh: 'ระบบ DDR5 แบบ 4 DIMMs มักทำงานที่ความเร็วต่ำกว่าสเปคสูงสุด แนะนำใช้แบบ 2 แถว (Dual-Channel)',
      affectedPart: 'ram',
    });
  }

  // --- AXIS 5: Physical Assembly / POST Check ---
  let postErrorCode: PostLedCode = 'NONE';
  if (detachedParts.has('psu')) {
    postErrorCode = 'PSU';
    errors.push({
      id: 'post-missing-psu',
      axis: 'assembly',
      severity: 'error',
      titleTh: 'ยังไม่ติดตั้งพาวเวอร์ซัพพลาย (PSU)',
      detailTh: 'กรุณาประกอบ PSU กลับเข้าเคสก่อนทดสอบเปิดเครื่อง',
      affectedPart: 'psu',
    });
  } else if (detachedParts.has('motherboard')) {
    postErrorCode = 'COMPAT';
    errors.push({
      id: 'post-missing-mobo',
      axis: 'assembly',
      severity: 'error',
      titleTh: 'ยังไม่ติดตั้งเมนบอร์ด',
      detailTh: 'กรุณาประกอบเมนบอร์ดกลับเข้าเคสก่อนทดสอบเปิดเครื่อง',
      affectedPart: 'motherboard',
    });
  } else if (detachedParts.has('cpu')) {
    postErrorCode = 'CPU';
    errors.push({
      id: 'post-missing-cpu',
      axis: 'assembly',
      severity: 'error',
      titleTh: 'ไฟเตือน CPU Debug LED: ไม่พบซีพียู',
      detailTh: 'กรุณาประกอบซีพียูลงซ็อกเก็ตก่อนกดทดสอบเปิดเครื่อง',
      affectedPart: 'cpu',
    });
  } else if (detachedParts.has('cooler')) {
    postErrorCode = 'COOLER';
    errors.push({
      id: 'post-missing-cooler',
      axis: 'assembly',
      severity: 'error',
      titleTh: 'CPU Fan Error: ยังไม่ติดตั้งชุดระบายความร้อน',
      detailTh: 'ระบบป้องกันความร้อนไม่อนุญาตให้บูตหากถอดซิงก์/ชุดน้ำออก',
      affectedPart: 'cooler',
    });
  } else if (detachedParts.has('ram')) {
    postErrorCode = 'DRAM';
    errors.push({
      id: 'post-missing-ram',
      axis: 'assembly',
      severity: 'error',
      titleTh: 'ไฟเตือน DRAM Debug LED: ไม่พบแรม',
      detailTh: 'กรุณาเสียบแถวแรมกลับลงสล็อตก่อนทดสอบเปิดเครื่อง',
      affectedPart: 'ram',
    });
  } else if (detachedParts.has('gpu') && gpu.visualTier !== 'onboard' && !cpu.hasIntegratedGpu) {
    postErrorCode = 'VGA';
    errors.push({
      id: 'post-missing-gpu',
      axis: 'assembly',
      severity: 'error',
      titleTh: 'ไฟเตือน VGA Debug LED: ไม่พบการ์ดจอแสดงผล',
      detailTh: 'ซีพียูไม่มีกราฟิกในตัว กรุณาเสียบการ์ดจอกลับเข้าสล็อต PCIe',
      affectedPart: 'gpu',
    });
  } else if (detachedParts.has('ssd')) {
    warnings.push({
      id: 'post-missing-ssd',
      axis: 'assembly',
      severity: 'warning',
      titleTh: 'ถอด NVMe SSD ออก (เข้าได้เฉพาะหน้า BIOS)',
      detailTh: 'เสียบ SSD กลับเข้าสล็อต M.2 เพื่อให้บูตเข้าสู่ระบบปฏิบัติการได้เต็มรูปแบบ',
      affectedPart: 'ssd',
    });
  }

  if (postErrorCode === 'NONE' && errors.length > 0) {
    postErrorCode = 'COMPAT';
  }

  const totalPriceThb = calculateTotalPriceThb(components);
  const allocationGuide = getBudgetAllocationGuide(totalPriceThb);

  return {
    isCompatible: errors.filter((e) => e.axis !== 'assembly').length === 0,
    canBoot: errors.length === 0,
    postErrorCode,
    recommendedPsuW,
    estimatedLoadW,
    psuHeadroomW,
    totalPriceThb,
    errors,
    warnings,
    allocationGuide,
  };
}
