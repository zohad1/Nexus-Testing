import ReactApexChart from 'react-apexcharts';

const DEFAULT_COLORS = ['#0A0A0A', '#4B5563', '#9CA3AF', '#E5E7EB'];

export default function DonutChart({
  series = [],
  labels = [],
  title,
  height = 300,
  colors,
}) {
  const options = {
    chart: {
      type: 'donut',
      toolbar: { show: false },
      fontFamily: "'Inter', sans-serif",
      background: 'transparent',
    },
    colors: colors ?? DEFAULT_COLORS,
    labels,
    legend: {
      position: 'bottom',
      fontFamily: "'Inter', sans-serif",
      fontSize: '12px',
      labels: { colors: '#4B5563' },
      markers: { size: 8, offsetX: -2 },
    },
    dataLabels: {
      enabled: true,
      style: {
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: '11px',
        fontWeight: '600',
        colors: ['#FFFFFF'],
      },
      dropShadow: { enabled: false },
    },
    plotOptions: {
      pie: {
        donut: {
          size: '65%',
          labels: {
            show: true,
            total: {
              show: true,
              label: 'Total',
              fontSize: '12px',
              fontFamily: "'JetBrains Mono', monospace",
              color: '#4B5563',
              formatter: (w) =>
                w.globals.seriesTotals.reduce((a, b) => a + b, 0),
            },
          },
        },
      },
    },
    stroke: {
      colors: ['#FFFFFF'],
      width: 2,
    },
    tooltip: {
      theme: 'light',
      style: { fontFamily: "'Inter', sans-serif", fontSize: '12px' },
    },
  };

  return (
    <div>
      {title && (
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>
          {title}
        </div>
      )}
      <ReactApexChart
        type="donut"
        series={series}
        options={options}
        height={height}
      />
    </div>
  );
}
