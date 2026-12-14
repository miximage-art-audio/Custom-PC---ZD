import * as THREE from 'three';
import {
  BuildComponents,
  CompatibilityReport,
  CpuSpec,
  MotherboardSpec,
  PowerState,
  PsuSpec,
} from '../types/pc';

export function createBrushedMetalBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const shade = 112 + Math.floor(Math.random() * 36);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createDeskMatTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#151922';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle architectural engineering grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Border stitch line
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 496, 240);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createMotherboardPcbTexture(
  mb: MotherboardSpec,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Deep matte fiberglass PCB base
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, 512, 640);

  // Diagonal copper-gold PCB trace bus lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const x1 = 40 + i * 10;
    ctx.beginPath();
    ctx.moveTo(x1, 140);
    ctx.lineTo(x1 + 38, 220);
    ctx.lineTo(x1 + 38, 490);
    ctx.stroke();
  }

  // Subtle accent silkscreen lines
  ctx.strokeStyle = mb.accentHex;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, 560);
  ctx.lineTo(240, 560);
  ctx.lineTo(270, 530);
  ctx.lineTo(480, 530);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Solder pads & mounting standoffs
  const holes = [
    [24, 24],
    [256, 24],
    [488, 24],
    [24, 320],
    [256, 320],
    [488, 320],
    [24, 616],
    [256, 616],
    [488, 616],
  ];
  for (const [hx, hy] of holes) {
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#090b10';
    ctx.fill();
  }

  // Silkscreen typography
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px "Chakra Petch", sans-serif';
  ctx.fillText(mb.chipset, 38, 598);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(`${mb.socket} · ${mb.ramGeneration} · ${mb.formFactor}`, 128, 596);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createCpuIhsTexture(cpu: CpuSpec, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Nickel-plated brushed metallic IHS
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#cfd6df');
  grad.addColorStop(0.5, '#aeb8c5');
  grad.addColorStop(1, '#dce2ea');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle etched border
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 228);

  // Vendor & model laser etching
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 26px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(cpu.vendor.toUpperCase(), 128, 86);

  ctx.font = '600 18px "JetBrains Mono", monospace';
  const shortModel = cpu.name.replace(/^(AMD |Intel )/, '');
  ctx.fillText(shortModel.slice(0, 18), 128, 128);

  ctx.fillStyle = '#334155';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(cpu.socket, 128, 166);
  ctx.fillText(`${cpu.tdpW}W TDP`, 128, 194);

  // Gold pin-1 triangle
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(22, 234);
  ctx.lineTo(44, 234);
  ctx.lineTo(22, 212);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createPsuLabelTexture(psu: PsuSpec, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, 512, 192);

  // Accent stripe
  ctx.fillStyle = psu.atx31 ? '#f59e0b' : '#64748b';
  ctx.fillRect(0, 0, 14, 192);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px "Chakra Petch", sans-serif';
  ctx.fillText(`${psu.wattage}W`, 36, 86);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`80 PLUS ${psu.efficiency.toUpperCase()}`, 36, 130);

  if (psu.atx31) {
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText('ATX 3.1 · 12V-2x6 READY', 36, 166);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText('STANDARD ATX 2.52', 36, 166);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export interface MonitorScreenRenderer {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  draw: (params: {
    powerState: PowerState;
    bootProgress: number;
    time: number;
    components: BuildComponents;
    report: CompatibilityReport;
    presetId: string;
    estimatedFps2k: number;
    estimatedFps4k: number;
  }) => void;
  dispose: () => void;
}

export function createMonitorScreenRenderer(anisotropy: number): MonitorScreenRenderer {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;

  const draw: MonitorScreenRenderer['draw'] = ({
    powerState,
    bootProgress,
    time,
    components,
    report,
    presetId,
    estimatedFps2k,
    estimatedFps4k,
  }) => {
    const w = canvas.width;
    const h = canvas.height;

    if (powerState === 'off') {
      // Deep glossy powered-off LCD panel with faint studio reflection sheen
      const offGrad = ctx.createLinearGradient(0, 0, w, h);
      offGrad.addColorStop(0, '#0a0d13');
      offGrad.addColorStop(0.5, '#07090e');
      offGrad.addColorStop(1, '#0c1018');
      ctx.fillStyle = offGrad;
      ctx.fillRect(0, 0, w, h);
      texture.needsUpdate = true;
      return;
    }

    if (powerState === 'error') {
      ctx.fillStyle = '#18090c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 42px "Chakra Petch", sans-serif';
      ctx.fillText(`POST DIAGNOSTIC HALT // ${report.postErrorCode}`, 64, 110);

      ctx.fillStyle = '#fca5a5';
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.fillText('SYSTEM CANNOT BOOT — HARDWARE CHECK FAILED', 64, 158);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '500 24px "IBM Plex Sans Thai", sans-serif';
      const topErrors = report.errors.slice(0, 4);
      topErrors.forEach((err, i) => {
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(`• ${err.titleTh}`, 64, 232 + i * 74);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '400 18px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(`  ${err.detailTh.slice(0, 74)}`, 64, 260 + i * 74);
        ctx.font = '500 24px "IBM Plex Sans Thai", sans-serif';
      });

      texture.needsUpdate = true;
      return;
    }

    if (powerState === 'booting') {
      ctx.fillStyle = '#070a10';
      ctx.fillRect(0, 0, w, h);

      if (bootProgress < 0.58) {
        // Stage 1: BIOS / UEFI POST terminal output
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 28px "Chakra Petch", sans-serif';
        ctx.fillText('RIGFORGE UEFI BIOS v2.6 — HARDWARE SELF-TEST (POST)', 52, 74);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 20px "JetBrains Mono", monospace';
        const lines = [
          `[ OK ] BUILD PROFILE : ${presetId} (${components.cpu.vendor} Platform)`,
          `[ OK ] PROCESSOR     : ${components.cpu.name} (${components.cpu.socket})`,
          `[ OK ] MOTHERBOARD   : ${components.motherboard.name} (${components.motherboard.chipset})`,
          `[ OK ] MEMORY INIT   : ${components.ram.name} Dual-Channel Verified`,
          `[ OK ] GRAPHICS PCIe : ${components.gpu.name} (${components.gpu.vramGb}GB VRAM)`,
          `[ OK ] NVMe STORAGE  : ${components.ssd.name} (${components.ssd.readSpeedMb} MB/s)`,
          `[ OK ] POWER RAIL    : ${components.psu.name} (Load ${report.estimatedLoadW}W)`,
          `[ OK ] THERMAL LOOP  : ${components.cooler.name} — RPM NOMINAL`,
        ];

        const visibleCount = Math.min(lines.length, Math.floor((bootProgress / 0.52) * lines.length) + 1);
        for (let i = 0; i < visibleCount; i++) {
          ctx.fillStyle = '#10b981';
          ctx.fillText('[ OK ]', 52, 136 + i * 44);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillText(lines[i].slice(6), 132, 136 + i * 44);
        }
      } else {
        // Stage 2: Sleek OS Boot Logo & Progress Ring
        const phase = (bootProgress - 0.58) / 0.42;
        const cx = w / 2;
        const cy = h / 2 - 20;

        const radGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 240);
        radGrad.addColorStop(0, `rgba(245, 158, 11, ${0.32 * phase})`);
        radGrad.addColorStop(1, 'rgba(7, 10, 16, 0)');
        ctx.fillStyle = radGrad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 76, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, 76, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * phase);
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.font = 'bold 42px "Chakra Petch", sans-serif';
        ctx.fillText('RIGFORGE OS', cx, cy + 14);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 18px "JetBrains Mono", monospace';
        ctx.fillText('INITIALIZING 3D BENCHMARK ENGINE...', cx, cy + 128);
        ctx.textAlign = 'left';
      }

      texture.needsUpdate = true;
      return;
    }

    // RUNNING STATE: Live Animated 3D GPU Stress Test & Hardware Telemetry Screen!
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#070b13');
    bgGrad.addColorStop(0.6, '#0d1424');
    bgGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const accent = components.cpu.vendor === 'Intel' ? '#38bdf8' : '#f59e0b';
    const secondary = components.gpu.accentHex || '#10b981';

    // Animated perspective cyber-horizon waveform & geometric benchmark viewport (left 65%)
    const vpX = 36;
    const vpY = 82;
    const vpW = 610;
    const vpH = 446;

    ctx.save();
    ctx.beginPath();
    ctx.rect(vpX, vpY, vpW, vpH);
    ctx.clip();

    const vpGrad = ctx.createRadialGradient(
      vpX + vpW * 0.5,
      vpY + vpH * 0.45,
      20,
      vpX + vpW * 0.5,
      vpY + vpH * 0.5,
      360
    );
    vpGrad.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    vpGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
    vpGrad.addColorStop(1, 'rgba(7, 11, 19, 0.98)');
    ctx.fillStyle = vpGrad;
    ctx.fillRect(vpX, vpY, vpW, vpH);

    // Animated perspective horizon grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.5;
    const horizonY = vpY + vpH * 0.62;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(vpX + vpW * 0.5 + i * 24, horizonY);
      ctx.lineTo(vpX + vpW * 0.5 + i * 110, vpY + vpH);
      ctx.stroke();
    }
    const scrollOffset = (time * 38) % 34;
    for (let j = 0; j < 7; j++) {
      const yPos = horizonY + ((j * 34 + scrollOffset) % 210);
      ctx.beginPath();
      ctx.moveTo(vpX, yPos);
      ctx.lineTo(vpX + vpW, yPos);
      ctx.stroke();
    }

    // Rotating 3D wireframe crystalline core (realtime GPU shader visual effect)
    const cx = vpX + vpW * 0.5;
    const cy = vpY + vpH * 0.42;
    const rings = 14;
    for (let r = 0; r < rings; r++) {
      const angle = time * 1.15 + (r / rings) * Math.PI;
      const rx = Math.abs(Math.cos(angle)) * 112 + 22;
      const ry = 104 + Math.sin(time * 2.2 + r) * 10;
      ctx.strokeStyle = r % 2 === 0 ? accent : secondary;
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(time * 2 + r);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, time * 0.4 + r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Glowing core flare
    const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 62);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.35, accent);
    coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();

    // Live audio-reactive style FPS sparkline at bottom of viewport
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= vpW; x += 12) {
      const wave =
        Math.sin(x * 0.04 + time * 5.2) * 12 +
        Math.cos(x * 0.09 - time * 3.1) * 6;
      const py = vpY + vpH - 46 + wave;
      if (x === 0) ctx.moveTo(vpX + x, py);
      else ctx.lineTo(vpX + x, py);
    }
    ctx.stroke();

    ctx.restore();

    // Viewport crisp frame
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(vpX, vpY, vpW, vpH);

    // Top bar
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "Chakra Petch", sans-serif';
    ctx.fillText(`RIGFORGE BENCHMARK // ${presetId}`, 36, 52);

    ctx.fillStyle = '#10b981';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('SYSTEM ONLINE · ALL RAILS NOMINAL', 580, 52);

    // Right Telemetry Column
    const rx = 672;
    const liveFps2k = Math.max(
      14,
      Math.round(estimatedFps2k + Math.sin(time * 3.7) * (estimatedFps2k * 0.03))
    );
    const liveFps4k = Math.max(
      8,
      Math.round(estimatedFps4k + Math.cos(time * 2.9) * (estimatedFps4k * 0.03))
    );
    const cpuTemp = Math.round(
      (components.cooler.type === 'aio_360'
        ? 54
        : components.cooler.type === 'aio_240'
          ? 60
          : components.cooler.type === 'air_dual'
            ? 64
            : 71) + Math.sin(time * 1.4) * 2
    );
    const gpuTemp = Math.round(
      (components.gpu.visualTier === 'waterforce' ? 49 : 63) + Math.cos(time * 1.1) * 2
    );
    const liveWatts = Math.round(report.estimatedLoadW * (0.88 + 0.06 * Math.sin(time * 2.2)));

    // FPS Hero Readout
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(rx, 82, 316, 126);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.strokeRect(rx, 82, 316, 126);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('2K ULTRA BENCHMARK', rx + 20, 112);

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 58px "Chakra Petch", sans-serif';
    ctx.fillText(`${liveFps2k}`, rx + 20, 178);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('FPS', rx + 148, 174);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(`4K: ${liveFps4k} FPS`, rx + 202, 174);

    // Metric Rows
    const metrics = [
      { label: 'CPU TEMP', value: `${cpuTemp}°C`, sub: components.cpu.name.slice(0, 22), color: accent },
      { label: 'GPU TEMP', value: `${gpuTemp}°C`, sub: components.gpu.name.slice(0, 22), color: secondary },
      {
        label: 'POWER DRAW',
        value: `${liveWatts}W`,
        sub: `PSU ${components.psu.wattage}W ${components.psu.atx31 ? 'ATX 3.1' : ''}`,
        color: '#f59e0b',
      },
      {
        label: 'MEMORY / SSD',
        value: `${components.ram.capacityGb}GB ${components.ram.generation}`,
        sub: `${components.ssd.readSpeedMb} MB/s PCIe Gen${components.ssd.pcieGen}`,
        color: '#a78bfa',
      },
    ];

    metrics.forEach((m, idx) => {
      const my = 228 + idx * 78;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.fillRect(rx, my, 316, 66);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(m.label, rx + 16, my + 24);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(m.sub, rx + 302, my + 24);
      ctx.fillStyle = m.color;
      ctx.font = 'bold 23px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(m.value, rx + 16, my + 54);
    });

    texture.needsUpdate = true;
  };

  return {
    canvas,
    texture,
    draw,
    dispose: () => {
      texture.dispose();
    },
  };
}
