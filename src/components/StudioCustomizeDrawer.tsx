import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  FileText,
  Palette,
  Power,
  Printer,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BuildComponents, BuildPreset, CompatibilityReport, PowerState } from '../types/pc';
import {
  CASE_FINISH_LIST,
  CaseFinishId,
  DEFAULT_APPEARANCE,
  formatQuotationSummaryText,
  generateQuotationNumber,
  parseImportedBuildJson,
  RGB_THEMES,
  RgbThemeId,
  SavedBuildRecord,
  serializeBuildForExport,
  StudioAppearance,
} from '../engine/phase3';

type StudioTab = 'appearance' | 'saved' | 'quotation';

interface StudioCustomizeDrawerProps {
  open: boolean;
  activePreset: BuildPreset;
  components: BuildComponents;
  report: CompatibilityReport;
  displayBudgetThb: number;
  powerState: PowerState;
  appearance: StudioAppearance;
  onChangeAppearance: (next: StudioAppearance) => void;
  savedBuilds: SavedBuildRecord[];
  onSaveCurrentBuild: (customName: string) => void;
  onLoadSavedBuild: (record: SavedBuildRecord) => void;
  onDeleteSavedBuild: (id: string) => void;
  onImportBuild: (
    buildName: string,
    basePreset: BuildPreset,
    importedComponents: BuildComponents,
    importedAppearance: StudioAppearance
  ) => void;
  onTogglePower: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const StudioCustomizeDrawer: React.FC<StudioCustomizeDrawerProps> = ({
  open,
  activePreset,
  components,
  report,
  displayBudgetThb,
  powerState,
  appearance,
  onChangeAppearance,
  savedBuilds,
  onSaveCurrentBuild,
  onLoadSavedBuild,
  onDeleteSavedBuild,
  onImportBuild,
  onTogglePower,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('appearance');
  const [buildName, setBuildName] = useState('');
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const quotationNo = useMemo(() => generateQuotationNumber(), []);

  if (!open) return null;

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = buildName.trim() || `${activePreset.id} — ${components.gpu.name}`;
    onSaveCurrentBuild(label);
    setBuildName('');
  };

  const handleCopySummary = async () => {
    const text = formatQuotationSummaryText(
      buildName,
      activePreset,
      components,
      report,
      displayBudgetThb,
      quotationNo
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify('คัดลอกสรุปสเปคลงคลิปบอร์ดแล้ว พร้อมส่งต่อได้เลย');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify('เบราว์เซอร์ไม่อนุญาตคัดลอกอัตโนมัติ กรุณาดาวน์โหลด JSON หรือพิมพ์ PDF แทน');
    }
  };

  const handleDownloadJson = () => {
    const payload = serializeBuildForExport(
      buildName,
      activePreset,
      components,
      report,
      appearance,
      displayBudgetThb
    );
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rigforge-${activePreset.id.toLowerCase()}-${quotationNo.toLowerCase()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(`ดาวน์โหลดไฟล์สเปค ${a.download} เรียบร้อย`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedBuildJson(text);
      if (!parsed.ok) {
        setImportError(parsed.errorTh);
      } else {
        onImportBuild(
          parsed.buildName,
          parsed.basePreset,
          parsed.components,
          parsed.appearance
        );
      }
    } catch {
      setImportError('เกิดข้อผิดพลาดระหว่างอ่านไฟล์');
    } finally {
      e.target.value = '';
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const quotationRows = [
    { cat: 'CPU', name: components.cpu.name, price: components.cpu.priceThb },
    { cat: 'Mainboard', name: components.motherboard.name, price: components.motherboard.priceThb },
    { cat: 'GPU', name: components.gpu.name, price: components.gpu.priceThb },
    { cat: 'RAM', name: components.ram.name, price: components.ram.priceThb },
    { cat: 'SSD', name: components.ssd.name, price: components.ssd.priceThb },
    { cat: 'Cooler', name: components.cooler.name, price: components.cooler.priceThb },
    { cat: 'PSU', name: components.psu.name, price: components.psu.priceThb },
    { cat: 'Case', name: components.pcCase.name, price: components.pcCase.priceThb },
  ];

  return (
    <aside
      role="dialog"
      aria-label="สตูดิโอแต่งไฟ บันทึกสเปค และส่งออกใบเสนอราคา"
      data-testid="studio-customize-drawer"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[490px] bg-[#0d1119] border-l border-white/10 shadow-2xl flex flex-col print:hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Palette className="w-4 h-4 text-amber-400 shrink-0" />
          <div>
            <h2 className="font-display text-base font-semibold tracking-wide text-slate-100">
              แต่งไฟเคส · บันทึกสเปค · ใบเสนอราคา
            </h2>
            <p className="text-xs text-slate-400">
              ปรับธีมสี 3 มิติแบบเรียลไทม์ บันทึกรายการโปรด และส่งออกสเปค
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างสตูดิโอ"
          className="w-8 h-8 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 3 Clean Studio Tabs */}
      <div
        role="tablist"
        aria-label="หมวดหมู่สตูดิโอ"
        className="px-5 pt-3 pb-0 border-b border-white/10 flex items-center gap-1 bg-[#101521]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'appearance'}
          data-testid="studio-tab-appearance"
          onClick={() => setTab('appearance')}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'appearance'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          แต่งสีเคส & ARGB
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'saved'}
          data-testid="studio-tab-saved"
          onClick={() => setTab('saved')}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'saved'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          บันทึกไว้ ({savedBuilds.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quotation'}
          data-testid="studio-tab-quotation"
          onClick={() => setTab('quotation')}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'quotation'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          ใบเสนอราคา
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {tab === 'appearance' && (
          <>
            {/* Case Finish Selector */}
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-semibold text-slate-200">
                  ผิววัสดุและสีตัวถังเคส (3D Case Finish)
                </h3>
                <button
                  type="button"
                  onClick={() => onChangeAppearance(DEFAULT_APPEARANCE)}
                  className="text-[11px] text-slate-400 hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  รีเซ็ตค่าเริ่มต้น
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {CASE_FINISH_LIST.map((finish) => {
                  const selected = appearance.caseFinish === finish.id;
                  return (
                    <button
                      key={finish.id}
                      type="button"
                      data-testid={`case-finish-${finish.id}`}
                      onClick={() =>
                        onChangeAppearance({
                          ...appearance,
                          caseFinish: finish.id as CaseFinishId,
                        })
                      }
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/12 border-amber-400/60'
                          : 'bg-[#141a26] border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-5 h-5 rounded-full border border-white/25 shrink-0"
                          style={{ backgroundColor: finish.swatchHex }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {finish.labelTh}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {finish.subtitleTh}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ARGB Lighting Theme Selector */}
            <section>
              <h3 className="text-xs font-semibold text-slate-200 mb-2.5">
                ธีมไฟ ARGB ภายในเคสและโต๊ะคอม
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {RGB_THEMES.map((theme) => {
                  const selected = appearance.rgbTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      data-testid={`rgb-theme-${theme.id}`}
                      onClick={() =>
                        onChangeAppearance({
                          ...appearance,
                          rgbTheme: theme.id as RgbThemeId,
                        })
                      }
                      className={`px-3 py-2.5 rounded-lg border flex items-center justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/12 border-amber-400/60 text-slate-100'
                          : 'bg-[#141a26] border-white/[0.08] text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                          style={{
                            background: theme.secondaryHex
                              ? `linear-gradient(135deg, ${theme.swatchHex} 0%, ${theme.secondaryHex} 100%)`
                              : theme.swatchHex,
                          }}
                        />
                        <span className="text-xs font-medium">{theme.labelTh}</span>
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 text-amber-400" />}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ARGB Brightness Slider */}
            <section className="p-3.5 rounded-lg bg-[#141a26] border border-white/[0.08]">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-slate-200">ความสว่างไฟ ARGB</span>
                <span className="font-mono-num text-amber-400 font-semibold">
                  {appearance.rgbBrightness}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={appearance.rgbBrightness}
                onChange={(e) =>
                  onChangeAppearance({
                    ...appearance,
                    rgbBrightness: Number(e.target.value),
                  })
                }
                aria-label="ระดับความสว่างไฟ ARGB"
                className="studio-range w-full"
              />
              {powerState === 'off' && (
                <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    เปิดเครื่องเพื่อดูแสงไฟและพัดลมเต็มกำลัง
                  </span>
                  <button
                    type="button"
                    onClick={onTogglePower}
                    className="h-7 px-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Power className="w-3 h-3" />
                    เปิดเครื่อง
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'saved' && (
          <>
            {/* Save Current Build Form */}
            <form
              onSubmit={handleSaveSubmit}
              className="p-3.5 rounded-lg bg-[#141a26] border border-white/[0.08] space-y-2.5"
            >
              <label
                htmlFor="save-build-name"
                className="block text-xs font-semibold text-slate-200"
              >
                บันทึกสเปคปัจจุบันไว้ในเครื่อง ({activePreset.id} · ~
                {displayBudgetThb.toLocaleString('th-TH')} ฿)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="save-build-name"
                  type="text"
                  value={buildName}
                  onChange={(e) => setBuildName(e.target.value)}
                  placeholder={`เช่น สเปคเล่นเกม 2K สีขาว (${activePreset.id})`}
                  className="flex-1 h-9 px-3 rounded-lg bg-[#0d1119] border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  data-testid="save-build-submit-btn"
                  className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  บันทึกสเปค
                </button>
              </div>
            </form>

            {/* Import JSON Build */}
            <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#111622] border border-white/[0.07]">
              <div className="text-xs text-slate-300">
                มีไฟล์สเปค RigForge (.json) จากเพื่อนหรือเครื่องอื่น?
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-3 rounded-md bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
                นำเข้า JSON
              </button>
            </div>

            {importError && (
              <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                {importError}
              </div>
            )}

            {/* Saved Builds List */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-200">
                รายการสเปคที่บันทึกไว้ ({savedBuilds.length})
              </h3>
              {savedBuilds.length === 0 ? (
                <div className="p-6 rounded-lg border border-dashed border-white/10 text-center text-xs text-slate-400">
                  ยังไม่มีสเปคที่บันทึกไว้ กรอกชื่อด้านบนแล้วกด “บันทึกสเปค” เพื่อเก็บชุดโปรดของคุณพร้อมธีมสีเคสและไฟ ARGB
                </div>
              ) : (
                <div className="space-y-2">
                  {savedBuilds.map((item) => (
                    <div
                      key={item.id}
                      data-testid="saved-build-card"
                      className="p-3 rounded-lg bg-[#141a26] border border-white/[0.08] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {item.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                          {item.cpuName} · {item.gpuName}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] font-mono-num text-amber-400">
                          <span>{item.basePresetId}</span>
                          <span className="text-slate-600">·</span>
                          <span>~{item.totalPriceThb.toLocaleString('th-TH')} ฿</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onLoadSavedBuild(item)}
                          className="h-8 px-2.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                        >
                          โหลดเข้า 3D
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedBuild(item.id)}
                          aria-label={`ลบ ${item.name}`}
                          className="h-8 w-8 rounded-md bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'quotation' && (
          <>
            {/* Quotation Preview Sheet */}
            <section className="rounded-xl bg-[#121723] border border-white/10 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#161d2c]">
                <div>
                  <div className="font-display text-xs font-bold tracking-wider text-amber-400">
                    RIGFORGE 3D QUOTATION
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-num">
                    เลขที่เอกสาร: {quotationNo}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400">งบประมาณรวม</div>
                  <div className="font-mono-num text-sm font-bold text-slate-100">
                    {displayBudgetThb.toLocaleString('th-TH')} ฿
                  </div>
                </div>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {quotationRows.map((row) => (
                  <div
                    key={row.cat}
                    className="px-4 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-2">
                        {row.cat}
                      </span>
                      <span className="text-slate-200">{row.name}</span>
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-300 whitespace-nowrap shrink-0">
                      {row.price.toLocaleString('th-TH')} ฿
                    </span>
                  </div>
                ))}
              </div>

              <div className="px-4 py-3 bg-[#0e131d] border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300 font-mono-num">
                <span>
                  โหลดไฟ ~{report.estimatedLoadW}W · แนะนำ PSU ≥ {report.recommendedPsuW}W
                </span>
                <span className={report.isCompatible ? 'text-emerald-400' : 'text-rose-400'}>
                  {report.isCompatible ? 'ผ่านตรวจ 4 แกน' : `ขัดแย้ง ${report.errors.length} จุด`}
                </span>
              </div>
            </section>

            {/* Export Action Buttons */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="copy-quotation-btn"
                onClick={handleCopySummary}
                className="h-10 px-3 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    คัดลอกแล้ว
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-amber-400" />
                    คัดลอกข้อความ
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="download-json-btn"
                onClick={handleDownloadJson}
                className="h-10 px-3 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" />
                ส่งออก JSON
              </button>

              <button
                type="button"
                data-testid="print-pdf-btn"
                onClick={handlePrintPdf}
                className="h-10 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                พิมพ์ / PDF
              </button>
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
