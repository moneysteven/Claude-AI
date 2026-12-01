import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { jmd } from '../lib/format'

// one series, one colour (brand red, validated on the dark surface); recessive solid hairline grid; text in text tokens, never the series colour
const SERIES = '#E5484D'
const tick = { fill: '#8A8A91', fontSize: 11 }
const tip = { contentStyle: { background: 'rgba(22,23,26,.86)', backdropFilter: 'blur(18px) saturate(160%)', WebkitBackdropFilter: 'blur(18px) saturate(160%)', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, color: '#F5F5F4', boxShadow: '0 16px 40px -16px rgba(0,0,0,.9)', fontSize: 13 },
  labelStyle: { color: '#A1A1A6' }, itemStyle: { color: '#F5F5F4' }, cursor: { fill: 'rgba(255,255,255,.04)' } }
const compact = (v: number) => (v >= 1_000_000 ? `${+(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${Math.round(v / 1000)}K` : String(v))
let drawn = new Set<string>()   // charts draw in once, on first view only

export function MoneyBars({ data, id, height = 220 }: { data: { label: string; value: number }[]; id: string; height?: number }) {
  const animate = !drawn.has(id) && !matchMedia('(prefers-reduced-motion: reduce)').matches; drawn.add(id)
  return (
    <div style={{ height }} role="img" aria-label={`Bar chart: ${data.filter(d => d.value).map(d => `${d.label} ${jmd(d.value)}`).join(', ') || 'no sales yet'}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,.06)" />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" tickMargin={8} />
          <YAxis tick={tick} tickLine={false} axisLine={false} width={40} tickFormatter={compact} allowDecimals={false} />
          <Tooltip {...tip} formatter={v => [jmd(Number(v)), 'Sales']} />
          <Bar dataKey="value" fill={SERIES} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={animate} animationDuration={700} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
export const resetChartDraws = () => { drawn = new Set() }
