export interface MissionCardData {
  captain: string;
  outcome: 'victory' | 'defeat';
  mode: 'explore' | 'combat';
  score: number;
  bestScore: number;
  doctrineTitle: string;
  doctrineColor: string;
  realmsVisited: number;
  planetsCount: number;
  wondersCount: number;
  bossesDefeated: number;
  elapsedText: string;
}

export function downloadMissionCardPng(data: MissionCardData): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep space background
  ctx.fillStyle = '#050814';
  ctx.fillRect(0, 0, 1200, 630);

  const g1 = ctx.createRadialGradient(930, 290, 20, 930, 290, 480);
  g1.addColorStop(0, `${data.doctrineColor}44`);
  g1.addColorStop(1, '#05081400');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 1200, 630);

  const g2 = ctx.createRadialGradient(220, 160, 10, 220, 160, 420);
  g2.addColorStop(0, 'rgba(56,217,245,0.2)');
  g2.addColorStop(1, 'rgba(5,8,20,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle starfield
  let seed = 4207;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 140; i++) {
    ctx.globalAlpha = 0.25 + rand() * 0.6;
    ctx.fillStyle = i % 5 === 0 ? '#a8ebff' : '#eef4fc';
    ctx.beginPath();
    ctx.arc(rand() * 1200, rand() * 630, 0.7 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Frame border
  ctx.strokeStyle = 'rgba(126,208,242,0.38)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, 1136, 566);

  // Brand lockup
  ctx.fillStyle = '#38d9f5';
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('ASTRAEA: KOZMİK ODİSE · GÖREV RAPORU', 74, 96);

  ctx.fillStyle = '#eef4fc';
  ctx.font = '800 58px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    data.outcome === 'victory' ? 'ODİSE TAMAMLANDI' : 'GÖREV SONA ERDİ',
    74,
    170,
  );

  ctx.fillStyle = data.doctrineColor;
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `${data.captain.toUpperCase()}  ·  ${data.doctrineTitle.toUpperCase()}`,
    74,
    218,
  );

  // Score highlight box
  ctx.fillStyle = 'rgba(10,18,38,0.82)';
  ctx.fillRect(74, 258, 430, 148);
  ctx.strokeStyle = data.doctrineColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(74, 258, 430, 148);

  ctx.fillStyle = '#9ab0ce';
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    data.mode === 'combat' ? 'SAVAŞ MODU SKORU' : 'KEŞİF MODU SKORU',
    102,
    296,
  );

  ctx.fillStyle = '#ffd584';
  ctx.font = '800 66px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(Math.round(data.score).toLocaleString('tr-TR'), 102, 368);

  // 4 Stat cards
  const stats = [
    { label: 'DİYAR', value: `${data.realmsVisited}/4` },
    { label: 'GEZEGEN', value: `${data.planetsCount}/25` },
    { label: 'KADİM ANIT', value: `${data.wondersCount}/12` },
    { label: 'BOSS / SÜRE', value: `${data.bossesDefeated} · ${data.elapsedText}` },
  ];
  stats.forEach((s, i) => {
    const bx = 74 + i * 268;
    const by = 436;
    ctx.fillStyle = 'rgba(8,14,30,0.86)';
    ctx.fillRect(bx, by, 248, 92);
    ctx.strokeStyle = 'rgba(126,208,242,0.26)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, 248, 92);

    ctx.fillStyle = '#9ab0ce';
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(s.label, bx + 20, by + 32);

    ctx.fillStyle = '#eef4fc';
    ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(s.value, bx + 20, by + 72);
  });

  // Right emblem
  ctx.save();
  ctx.translate(930, 270);
  ctx.strokeStyle = '#38d9f5';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = data.doctrineColor;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 82 : 26;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#050814';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Footer URL
  ctx.fillStyle = '#7f96b8';
  ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `En İyi Skor: ${Math.round(data.bestScore).toLocaleString('tr-TR')}   ·   imza464-cmyk.github.io/ASTRAEA`,
    74,
    572,
  );

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `astraea-gorev-karti-${Date.now()}.png`;
  link.click();
}
