import { useMemo, useState } from 'react';
import { formatKES } from '../utils/fintech';
import type { ChartPoint } from '../data/demoData';

interface ActivityChartProps {
  data: ChartPoint[];
  variant?: 'earnings' | 'balance' | 'flow';
  height?: number;
  dark?: boolean;
}

export function ActivityChart({
  data,
  variant = 'balance',
  height = 230,
  dark = true,
}: ActivityChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 640;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { maxVal, minVal, points, linePath, areaPath } = useMemo(() => {
    const vals =
      variant === 'earnings'
        ? data.map((d) => d.earnings)
        : variant === 'balance'
          ? data.map((d) => d.balance)
          : data.flatMap((d) => [d.deposits, d.withdrawals]);
    const rawMax = Math.max(...vals, 500);
    const rawMin = variant === 'balance' ? Math.max(0, Math.min(...vals) * 0.78) : 0;
    const range = Math.max(rawMax - rawMin, 100);

    const pts = data.map((d, i) => {
      const value = variant === 'earnings' ? d.earnings : d.balance;
      const x =
        data.length === 1
          ? padLeft + plotW / 2
          : padLeft + (i / (data.length - 1)) * plotW;
      const y = padTop + plotH - ((value - rawMin) / range) * plotH;
      return { x, y, item: d };
    });

    const line = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area =
      pts.length > 0
        ? `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    return { maxVal: rawMax, minVal: rawMin, points: pts, linePath: line, areaPath: area };
  }, [data, variant, plotW, plotH]);

  const ticks = [0, 0.5, 1].map((ratio) => {
    const val = minVal + (maxVal - minVal) * (1 - ratio);
    const y = padTop + ratio * plotH;
    return { val: Math.round(val), y };
  });

  const activePoint = hoverIdx !== null && data[hoverIdx] ? data[hoverIdx] : null;
  const gridColor = dark ? 'rgba(148,163,184,0.12)' : '#E2E8F0';
  const labelColor = dark ? '#94A3B8' : '#64748B';
  const strokeColor = variant === 'earnings' ? '#F0C954' : '#38BDF8';
  const gradId = `pwChart_${variant}_${dark ? 'd' : 'l'}`;

  return (
    <div className="relative w-full">
      <div className="mb-2 flex min-h-[24px] flex-wrap items-center justify-between gap-2 text-xs">
        {activePoint ? (
          <div
            className={`flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums ${
              dark ? 'text-slate-200' : 'text-[#050B18]'
            }`}
          >
            <span className="font-sans font-semibold text-white">{activePoint.label}</span>
            <span className="text-[#F0C954]">Earnings {formatKES(activePoint.earnings)}</span>
            <span className="text-[#38BDF8]">Balance {formatKES(activePoint.balance)}</span>
            <span className="text-slate-400">Out {formatKES(activePoint.withdrawals)}</span>
          </div>
        ) : (
          <span className={dark ? 'text-slate-400' : 'text-slate-500'}>
            {variant === 'earnings'
              ? 'Task & referral earnings (KES)'
              : variant === 'balance'
                ? 'Wallet balance trajectory (KES)'
                : 'Inflows (electric blue) vs withdrawals (gold)'}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={
          variant === 'earnings'
            ? 'Earnings trend chart'
            : variant === 'balance'
              ? 'Account balance trend chart'
              : 'Inflows and withdrawals chart'
        }
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t.y}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={t.y}
              y2={t.y}
              stroke={gridColor}
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x={padLeft - 10}
              y={t.y + 4}
              textAnchor="end"
              fill={labelColor}
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
            >
              {t.val >= 1000 ? `${(t.val / 1000).toFixed(t.val >= 10000 ? 0 : 1)}k` : t.val}
            </text>
          </g>
        ))}

        {variant !== 'flow' ? (
          <>
            <path d={areaPath} fill={`url(#${gradId})`} className="pw-chart-area" />
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pw-chart-line"
            />
            {points.map((p, idx) => (
              <g
                key={p.item.label}
                onMouseEnter={() => setHoverIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={p.x - plotW / Math.max(data.length, 2) / 2}
                  y={padTop}
                  width={plotW / Math.max(data.length, 2)}
                  height={plotH + padBottom}
                  fill="transparent"
                />
                {hoverIdx === idx && (
                  <line
                    x1={p.x}
                    x2={p.x}
                    y1={padTop}
                    y2={padTop + plotH}
                    stroke={strokeColor}
                    strokeOpacity="0.45"
                    strokeDasharray="3 3"
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={hoverIdx === idx ? 5.5 : 3.5}
                  fill={dark ? '#0A1428' : '#FFFFFF'}
                  stroke={strokeColor}
                  strokeWidth="2.2"
                  className="transition-all duration-150"
                />
                <text
                  x={p.x}
                  y={height - 10}
                  textAnchor="middle"
                  fill={labelColor}
                  fontSize="11"
                  fontFamily="DM Sans, sans-serif"
                >
                  {p.item.label}
                </text>
              </g>
            ))}
          </>
        ) : (
          data.map((d, idx) => {
            const slotW = plotW / data.length;
            const barW = Math.min(22, slotW * 0.28);
            const centerX = padLeft + slotW * idx + slotW / 2;
            const depH = (d.deposits / Math.max(maxVal, 1)) * plotH;
            const witH = (d.withdrawals / Math.max(maxVal, 1)) * plotH;
            return (
              <g
                key={d.label}
                onMouseEnter={() => setHoverIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={padLeft + slotW * idx}
                  y={padTop}
                  width={slotW}
                  height={plotH + padBottom}
                  fill={hoverIdx === idx ? 'rgba(148,163,184,0.08)' : 'transparent'}
                  rx="4"
                />
                <rect
                  x={centerX - barW - 2}
                  y={padTop + plotH - depH}
                  width={barW}
                  height={Math.max(depH, 2)}
                  rx="3"
                  fill="#38BDF8"
                />
                <rect
                  x={centerX + 2}
                  y={padTop + plotH - witH}
                  width={barW}
                  height={Math.max(witH, 2)}
                  rx="3"
                  fill="#F0C954"
                />
                <text
                  x={centerX}
                  y={height - 10}
                  textAnchor="middle"
                  fill={labelColor}
                  fontSize="11"
                  fontFamily="DM Sans, sans-serif"
                >
                  {d.label}
                </text>
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
}
