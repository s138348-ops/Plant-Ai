// Chart wrappers. Colours come from CSS tokens (validated for CVD separation in light and dark),
// marks are thin, one y-axis per chart, legends for ≥2 series, hover tooltips everywhere.
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TornadoBar } from '../engine/analysis';
import type { YearRow } from '../engine/types';
import { omr } from '../lib/format';

export const C = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];
const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false } as const;
const tip = { contentStyle: { background: 'var(--panel)', border: '1px solid var(--border-strong)', borderRadius: 6, fontSize: 12, color: 'var(--text)' }, labelStyle: { color: 'var(--text)', fontWeight: 600 }, itemStyle: { color: 'var(--text)' } };
const money = (v: number) => {
  const a = Math.abs(v);
  if (v === 0) return '0';
  if (a >= 1e9) return `${(v / 1e9).toFixed(a >= 1e10 ? 0 : 1)} B`;
  if (a >= 1e6) return `${(v / 1e6).toFixed(a >= 1e7 ? 0 : 1)} M`;
  if (a >= 1e3) return `${(v / 1e3).toFixed(0)} k`;
  return omr(v);
};

export function CashFlowChart({ rows, height = 280, discounted }: { rows: YearRow[]; height?: number; discounted?: boolean }) {
  const data = rows.map((r) => ({ year: r.year, phase: r.phase, annual: discounted ? r.discountedFcff : r.fcffUnlevered, cumulative: discounted ? r.cumulativeDiscountedFcff : r.cumulativeFcff }));
  const build = data.filter((d) => d.phase === 'construction');
  const first = build[0]?.year;
  const last = build[build.length - 1]?.year;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 22, right: 12, bottom: 0, left: 4 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        {first !== undefined && (
          <ReferenceArea x1={first} x2={last} fill="var(--chart-5)" fillOpacity={0.12} stroke="none" label={{ value: `Build ${build.length} yr`, position: 'top', fontSize: 11, fill: 'var(--text-2)' }} />
        )}
        <XAxis dataKey="year" {...axis} />
        <YAxis {...axis} tickFormatter={money} width={72} />
        <Tooltip {...tip} formatter={(v: number) => `${omr(v, 0)} OMR`} labelFormatter={(y: number) => `${y}${build.some((b) => b.year === y) ? ' – construction' : ' – operation'}`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <ReferenceLine y={0} stroke="var(--border-strong)" />
        <Bar isAnimationActive={false} dataKey="annual" name={discounted ? 'Discounted annual cash flow' : 'Annual project cash flow (FCFF)'} maxBarSize={22} radius={[3, 3, 0, 0]} fill={C[0]}>
          {data.map((d, k) => (
            <Cell key={k} fill={d.annual >= 0 ? C[0] : C[4]} />
          ))}
        </Bar>
        <Line isAnimationActive={false} dataKey="cumulative" name="Cumulative cash position" stroke={C[1]} strokeWidth={2} dot={{ r: 3 }} type="linear" />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function HBarChart({ data, height, color = C[0], unit = 'OMR' }: { data: { label: string; value: number }[]; height?: number; color?: string; unit?: string }) {
  const h = height ?? Math.max(120, data.length * 28 + 30);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, bottom: 0, left: 4 }}>
        <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
        <XAxis type="number" {...axis} tickFormatter={money} />
        <YAxis type="category" dataKey="label" {...axis} width={170} interval={0} />
        <Tooltip {...tip} formatter={(v: number) => `${omr(v, 0)} ${unit}`} cursor={{ fill: 'var(--panel-2)' }} />
        <Bar isAnimationActive={false} dataKey="value" fill={color} radius={[0, 3, 3, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TornadoChart({ base, bars }: { base: number; bars: TornadoBar[] }) {
  const top = bars.slice(0, 10);
  const lo = Math.min(base, ...top.map((b) => Math.min(b.npvLow, b.npvHigh)));
  const hi = Math.max(base, ...top.map((b) => Math.max(b.npvLow, b.npvHigh)));
  const W = 640;
  const L = 190;
  const R = 70;
  const rowH = 26;
  const H = top.length * rowH + 40;
  const x = (v: number) => L + ((v - lo) / (hi - lo || 1)) * (W - L - R);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 820 }} role="img" aria-label="Tornado chart of NPV sensitivity">
      <line x1={x(base)} x2={x(base)} y1={10} y2={H - 22} stroke="var(--text-2)" strokeDasharray="3 3" />
      <text x={x(base)} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--text-2)">
        Base NPV {omr(base)}
      </text>
      {top.map((b, k) => {
        const y = 14 + k * rowH;
        const segs = [
          { v: b.npvLow, rel: b.low, c: C[4] },
          { v: b.npvHigh, rel: b.high, c: C[0] },
        ];
        return (
          <g key={b.key}>
            <title>{`${b.label}: ${fmtRel(b.low)} → NPV ${omr(b.npvLow)}; ${fmtRel(b.high)} → NPV ${omr(b.npvHigh)}\n${b.basis}`}</title>
            <text x={L - 8} y={y + 13} textAnchor="end" fontSize={11.5} fill="var(--text)">
              {b.label}
            </text>
            {segs.map((s, j) => {
              const a = Math.min(x(base), x(s.v));
              const w = Math.max(1, Math.abs(x(s.v) - x(base)));
              return <rect key={j} x={a} y={y + 2} width={w} height={rowH - 8} rx={3} fill={s.c} opacity={0.9} />;
            })}
            <text x={W - R + 6} y={y + 13} fontSize={10.5} fill="var(--text-2)">
              {omr(b.swing)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
const fmtRel = (r: number) => `${r >= 0 ? '+' : ''}${(r * 100).toFixed(0)}%`;

export function HistogramChart({ bins, height = 240 }: { bins: { x0: number; x1: number; count: number }[]; height?: number }) {
  const data = bins.map((b) => ({ mid: (b.x0 + b.x1) / 2, count: b.count, label: `${omr(b.x0)} … ${omr(b.x1)}` }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barCategoryGap={1}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="mid" {...axis} tickFormatter={money} />
        <YAxis {...axis} width={36} />
        <Tooltip {...tip} labelFormatter={(_, p) => (p?.[0]?.payload?.label ? `NPV ${p[0].payload.label}` : '')} formatter={(v: number) => [`${v} runs`, 'Count']} />
        <Bar isAnimationActive={false} dataKey="count" radius={[3, 3, 0, 0]}>
          {data.map((d, k) => (
            <Cell key={k} fill={d.mid >= 0 ? C[0] : C[4]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SpiderChart({ data, series, height = 280 }: { data: Record<string, number>[]; series: { key: string; label: string }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 4 }}>
        <CartesianGrid stroke="var(--chart-grid)" />
        <XAxis dataKey="rel" {...axis} tickFormatter={(v) => fmtRel(v)} />
        <YAxis {...axis} tickFormatter={money} width={58} />
        <Tooltip {...tip} labelFormatter={(v) => `Change ${fmtRel(Number(v))}`} formatter={(v: number) => `${omr(v, 0)} OMR`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <ReferenceLine y={0} stroke="var(--border-strong)" />
        {series.slice(0, 5).map((s, k) => (
          <Line isAnimationActive={false} key={s.key} dataKey={s.key} name={s.label} stroke={C[k]} strokeWidth={2} dot={{ r: 3 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function BreakEvenChart({ data, current, height = 260 }: { data: { util: number; revenue: number; totalCost: number; fixedCost: number }[]; current: number; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 4 }}>
        <CartesianGrid stroke="var(--chart-grid)" />
        <XAxis dataKey="util" {...axis} tickFormatter={(v) => `${v}%`} />
        <YAxis {...axis} tickFormatter={money} width={58} />
        <Tooltip {...tip} labelFormatter={(v) => `Capacity utilisation ${v}%`} formatter={(v: number) => `${omr(v, 0)} OMR/yr`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <ReferenceLine x={Math.round(current * 20) * 5} stroke="var(--text-2)" strokeDasharray="3 3" label={{ value: 'Plan', fontSize: 11, fill: 'var(--text-2)' }} />
        <Line isAnimationActive={false} dataKey="revenue" name="Revenue" stroke={C[0]} strokeWidth={2} dot={false} />
        <Line isAnimationActive={false} dataKey="totalCost" name="Total cost" stroke={C[1]} strokeWidth={2} dot={false} />
        <Line isAnimationActive={false} dataKey="fixedCost" name="Fixed cost" stroke={C[3]} strokeWidth={2} dot={false} strokeDasharray="5 4" />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function GroupBarChart({ data, series, height = 260, unit = 'OMR' }: { data: Record<string, number | string>[]; series: { key: string; label: string }[]; height?: number; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="name" {...axis} interval={0} />
        <YAxis {...axis} tickFormatter={money} width={58} />
        <Tooltip {...tip} formatter={(v: number) => `${omr(v, 0)} ${unit}`} cursor={{ fill: 'var(--panel-2)' }} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        <ReferenceLine y={0} stroke="var(--border-strong)" />
        {series.map((s, k) => (
          <Bar isAnimationActive={false} key={s.key} dataKey={s.key} name={s.label} fill={C[k]} radius={[3, 3, 0, 0]} maxBarSize={36} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function LinesChart({ data, xKey, series, height = 260, yFmt = money, xFmt }: { data: Record<string, number>[]; xKey: string; series: { key: string; label: string }[]; height?: number; yFmt?: (v: number) => string; xFmt?: (v: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 4 }}>
        <CartesianGrid stroke="var(--chart-grid)" />
        <XAxis dataKey={xKey} {...axis} tickFormatter={xFmt} />
        <YAxis {...axis} tickFormatter={yFmt} width={58} />
        <Tooltip {...tip} formatter={(v: number) => yFmt(v)} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, k) => (
          <Line isAnimationActive={false} key={s.key} dataKey={s.key} name={s.label} stroke={C[k]} strokeWidth={2} dot={{ r: 3 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
