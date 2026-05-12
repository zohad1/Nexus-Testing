export const nexusTheme = {
  axis: {
    style: {
      axis: { stroke: 'rgba(0,0,0,0.08)' },
      axisLabel: {
        fill: '#4B5563',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 10,
        padding: 30,
      },
      grid: { stroke: 'rgba(0,0,0,0.06)', strokeDasharray: '4 2' },
      ticks: { stroke: 'transparent', size: 0 },
      tickLabels: {
        fill: '#4B5563',
        fontFamily: 'JetBrains Mono',
        fontSize: 10,
      },
    },
  },
  chart: { padding: { top: 16, right: 60, bottom: 40, left: 16 } },
  line: { style: { data: { stroke: '#0A0A0A', strokeWidth: 2 } } },
  area: {
    style: {
      data: {
        fill: 'rgba(0,0,0,0.04)',
        stroke: '#0A0A0A',
        strokeWidth: 2,
      },
    },
  },
  scatter: {
    style: { data: { fill: '#0A0A0A', opacity: 0.6 } },
  },
  bar: {
    style: { data: { fill: 'rgba(0,0,0,0.15)', width: 6 } },
  },
};
