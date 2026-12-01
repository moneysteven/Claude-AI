import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { jmd } from '../lib/format'

const axis = { stroke: 'rgba(255,255,255,.35)', fontSize: 11, tickLine: false, axisLine: false }
const tip = { contentStyle: { background: 'rgba(34,36,41,.82)', backdropFilter: 'blur(18px) saturate(180%)', WebkitBackdropFilter: 'blur(18px) saturate(180%)', border: '1px solid rgba(255,255,255,.12)', borderRadius: 14, color: '#F4F4F2', boxShadow: '0 16px 40px -16px rgba(0,0,0,.8)' }, cursor: { fill: 'rgba(255,255,255,.04)' } }
let drawn = new Set<string>()   // charts draw in once, on first view only

export function MoneyBars({ data, id, height = 220 }: { data: { label: string; value: number }[]; id: string; height?: number }) {
  const animate = !drawn.has(id) && !matchMedia('(prefers-reduced-motion: reduce)').matches; drawn.add(id)
  return (
    <div style={{ height }} role="img" aria-label={`Bar chart: ${data.filter(d => d.value).map(d => `${d.label} ${jmd(d.value)}`).join(', ') || 'no sales yet'}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,.05)" />
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
          <YAxis {...axis} width={56} tickFormatter={v => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
          <Tooltip {...tip} formatter={v => [jmd(Number(v)), 'Sales']} />
          <Bar dataKey="value" fill="#D21F26" radius={[4, 4, 0, 0]} isAnimationActive={animate} animationDuration={600} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

const PIE = ['#D21F26', '#FFC21A', '#62B0EA', '#5FE08A', '#A3A8AE']
export function SplitPie({ data, id }: { data: { label: string; value: number }[]; id: string }) {
  const animate = !drawn.has(id) && !matchMedia('(prefers-reduced-motion: reduce)').matches; drawn.add(id)
  return (
    <div style={{ height: 200 }} role="img" aria-label={`Split: ${data.map(d => `${d.label} ${jmd(d.value)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="label" innerRadius={52} outerRadius={80} stroke="#15171A" isAnimationActive={animate} animationDuration={600}>
            {data.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
          </Pie>
          <Tooltip {...tip} formatter={(v, n) => [jmd(Number(v)), String(n)]} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
export const PIE_COLORS = PIE
export const resetChartDraws = () => { drawn = new Set() }
