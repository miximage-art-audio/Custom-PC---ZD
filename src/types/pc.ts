export type Vendor = 'Intel' | 'AMD';
export type CpuSocket = 'LGA1700' | 'LGA1851' | 'AM4' | 'AM5';
export type RamGeneration = 'DDR4' | 'DDR5';
export type FormFactor = 'mATX' | 'ATX';
export type CoolerType = 'stock' | 'air_single' | 'air_dual' | 'aio_240' | 'aio_360';
export type GpuVisualTier =
  | 'onboard'
  | 'compact'
  | 'dual_fan'
  | 'triple_fan'
  | 'flagship'
  | 'dual_pro'
  | 'waterforce';

export type PartId =
  | 'glass_panel'
  | 'gpu'
  | 'cooler'
  | 'ram'
  | 'cpu'
  | 'ssd'
  | 'psu'
  | 'motherboard';

export type CameraPreset = 'desk' | 'inside' | 'monitor' | 'top';

export type PowerState = 'off' | 'booting' | 'running' | 'error';

export type PostLedCode = 'NONE' | 'PSU' | 'CPU' | 'DRAM' | 'VGA' | 'COOLER' | 'COMPAT';

export interface CpuSpec {
  id: string;
  name: string;
  vendor: Vendor;
  socket: CpuSocket;
  tdpW: number;
  coresLabel: string;
  coolerIncluded: boolean;
  hasIntegratedGpu: boolean;
  tier: 1 | 2 | 3 | 4 | 5;
  priceThb: number;
}

export interface MotherboardSpec {
  id: string;
  name: string;
  chipset: string;
  socket: CpuSocket;
  ramGeneration: RamGeneration;
  formFactor: FormFactor;
  hasWifi: boolean;
  accentHex: string;
  priceThb: number;
}

export interface GpuSpec {
  id: string;
  name: string;
  vramGb: number;
  tdpW: number;
  lengthMm: number;
  requires12v2x6: boolean;
  visualTier: GpuVisualTier;
  tier: 0 | 1 | 2 | 3 | 4 | 5;
  accentHex: string;
  priceThb: number;
}

export interface RamSpec {
  id: string;
  name: string;
  capacityGb: number;
  sticks: 2 | 4;
  generation: RamGeneration;
  speedMt: number;
  hasRgb: boolean;
  priceThb: number;
}

export interface SsdSpec {
  id: string;
  name: string;
  capacityGb: number;
  pcieGen: 3 | 4 | 5;
  readSpeedMb: number;
  priceThb: number;
}

export interface PsuSpec {
  id: string;
  name: string;
  wattage: number;
  efficiency: '80+' | 'Bronze' | 'Gold' | 'Platinum';
  atx31: boolean;
  has12v2x6: boolean;
  priceThb: number;
}

export interface CoolerSpec {
  id: string;
  name: string;
  type: CoolerType;
  maxTdpW: number;
  hasRgb: boolean;
  priceThb: number;
}

export interface CaseSpec {
  id: string;
  name: string;
  formFactor: FormFactor;
  maxGpuLengthMm: number;
  supports360Aio: boolean;
  showcaseGlass: boolean;
  priceThb: number;
}

export interface BuildComponents {
  cpu: CpuSpec;
  motherboard: MotherboardSpec;
  gpu: GpuSpec;
  ram: RamSpec;
  ssd: SsdSpec;
  psu: PsuSpec;
  cooler: CoolerSpec;
  pcCase: CaseSpec;
}

export interface BuildPreset {
  id: string; // e.g. "SET-01"
  index: number; // 1..30
  tierGroup: 1 | 2 | 3 | 4;
  targetBudgetThb: number;
  vendor: Vendor;
  title: string;
  useCaseTh: string;
  useCaseTags: string[];
  estimatedFps1080p: number;
  estimatedFps2k: number;
  estimatedFps4k: number;
  components: BuildComponents;
}

export type IssueSeverity = 'error' | 'warning';

export type IssueAxis =
  | 'platform'
  | 'power'
  | 'thermal_clearance'
  | 'bottleneck'
  | 'assembly';

export interface CompatibilityIssue {
  id: string;
  axis: IssueAxis;
  severity: IssueSeverity;
  titleTh: string;
  detailTh: string;
  affectedPart?: PartId;
}

export interface BudgetAllocationGuide {
  tierNameTh: string;
  strategyTh: string;
  gpuSharePct: string;
  cpuSharePct: string;
  recommendedPlatform: string;
}

export interface CompatibilityReport {
  isCompatible: boolean;
  canBoot: boolean;
  postErrorCode: PostLedCode;
  recommendedPsuW: number;
  estimatedLoadW: number;
  psuHeadroomW: number;
  totalPriceThb: number;
  errors: CompatibilityIssue[];
  warnings: CompatibilityIssue[];
  allocationGuide: BudgetAllocationGuide;
}
