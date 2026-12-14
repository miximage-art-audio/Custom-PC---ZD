import React, { useMemo } from 'react';
import { BuildComponents, BuildPreset, CompatibilityReport } from '../types/pc';
import { CASE_FINISHES, generateQuotationNumber, RGB_THEMES, StudioAppearance } from '../engine/phase3';

interface PrintQuotationSheetProps {
  activePreset: BuildPreset;
  components: BuildComponents;
  report: CompatibilityReport;
  displayBudgetThb: number;
  appearance: StudioAppearance;
}

export const PrintQuotationSheet: React.FC<PrintQuotationSheetProps> = ({
  activePreset,
  components,
  report,
  displayBudgetThb,
  appearance,
}) => {
  const quoteNo = useMemo(() => generateQuotationNumber(), []);
  const dateStr = useMemo(
    () =>
      new Date().toLocaleDateString('th-TH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    []
  );

  const rows = [
    { no: 1, cat: 'CPU', name: components.cpu.name, spec: `${components.cpu.socket} · ${components.cpu.coresLabel}`, price: components.cpu.priceThb },
    { no: 2, cat: 'Mainboard', name: components.motherboard.name, spec: `${components.motherboard.chipset} · ${components.motherboard.ramGeneration} · ${components.motherboard.formFactor}`, price: components.motherboard.priceThb },
    { no: 3, cat: 'Graphics Card', name: components.gpu.name, spec: `VRAM ${components.gpu.vramGb}GB · ยาว ${components.gpu.lengthMm}mm`, price: components.gpu.priceThb },
    { no: 4, cat: 'Memory (RAM)', name: components.ram.name, spec: `${components.ram.generation} ${components.ram.speedMt} MT/s`, price: components.ram.priceThb },
    { no: 5, cat: 'Storage (SSD)', name: components.ssd.name, spec: `PCIe Gen ${components.ssd.pcieGen} · ${components.ssd.readSpeedMb.toLocaleString('th-TH')} MB/s`, price: components.ssd.priceThb },
    { no: 6, cat: 'CPU Cooler', name: components.cooler.name, spec: `รองรับ TDP สูงสุด ${components.cooler.maxTdpW}W`, price: components.cooler.priceThb },
    { no: 7, cat: 'Power Supply', name: components.psu.name, spec: `${components.psu.wattage}W 80+ ${components.psu.efficiency}${components.psu.atx31 ? ' · ATX 3.1' : ''}`, price: components.psu.priceThb },
    { no: 8, cat: 'PC Case', name: components.pcCase.name, spec: `${components.pcCase.formFactor} · สี ${CASE_FINISHES[appearance.caseFinish].labelTh}`, price: components.pcCase.priceThb },
  ];

  const rgbLabel = RGB_THEMES.find((t) => t.id === appearance.rgbTheme)?.labelTh ?? appearance.rgbTheme;

  return (
    <div className="hidden print:block bg-white text-slate-900 p-8 min-h-screen font-sans">
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-wider">RIGFORGE 3D — ใบเสนอราคาสเปคคอมพิวเตอร์</h1>
          <p className="text-xs text-slate-600 mt-1">
            ชุดสเปคอ้างอิง {activePreset.id} · {activePreset.title} · ธีมไฟ {rgbLabel}
          </p>
        </div>
        <div className="text-right text-xs">
          <div className="font-mono font-bold text-sm">{quoteNo}</div>
          <div className="text-slate-600 mt-0.5">วันที่: {dateStr}</div>
        </div>
      </div>

      <table className="w-full mt-6 border-collapse text-xs">
        <thead>
          <tr className="border-b-2 border-slate-800 text-left">
            <th className="py-2 pr-2">#</th>
            <th className="py-2 pr-3">หมวดหมู่</th>
            <th className="py-2 pr-3">รุ่นอุปกรณ์</th>
            <th className="py-2 pr-3">รายละเอียดทางเทคนิค</th>
            <th className="py-2 text-right">ราคาประมาณ (บาท)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.no} className="border-b border-slate-200">
              <td className="py-2 pr-2 font-mono">{r.no}</td>
              <td className="py-2 pr-3 font-semibold">{r.cat}</td>
              <td className="py-2 pr-3">{r.name}</td>
              <td className="py-2 pr-3 text-slate-600">{r.spec}</td>
              <td className="py-2 text-right font-mono">{r.price.toLocaleString('th-TH')}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 flex items-start justify-between border-t-2 border-slate-900 pt-4 text-xs">
        <div className="space-y-1 text-slate-700">
          <div>
            <strong>ผลการตรวจสอบความเข้ากันได้ 4 แกน:</strong>{' '}
            {report.isCompatible ? 'ผ่านมาตรฐาน 100%' : `พบข้อขัดแย้ง ${report.errors.length} รายการ`}
          </div>
          <div>
            <strong>กำลังไฟ Full Load:</strong> ~{report.estimatedLoadW}W (แนะนำ PSU ≥ {report.recommendedPsuW}W)
          </div>
          <div>
            <strong>ประมาณการเฟรมเรต:</strong> 1080p ~{activePreset.estimatedFps1080p} FPS · 2K ~
            {activePreset.estimatedFps2k} FPS · 4K ~{activePreset.estimatedFps4k} FPS
          </div>
        </div>
        <div className="text-right">
          <div className="text-slate-600">งบประมาณรวมโดยประมาณ (เฉพาะตัวเครื่อง)</div>
          <div className="text-2xl font-bold font-mono mt-1">
            {displayBudgetThb.toLocaleString('th-TH')} บาท
          </div>
        </div>
      </div>
    </div>
  );
};
