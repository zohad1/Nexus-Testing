import ReactApexChart from 'react-apexcharts';

export default function GaugeChart({
  value = 0,
  max = 100,
  label = 'Value',
  color = '#0A0A0A',
}) {
  const pct = Math.round((value / max) * 100);

  const options = {
    chart: {
      type: 'radialBar',
      toolbar: { show: false },
      fontFamily: "'Inter', sans-serif",
      background: 'transparent',
    },
    plotOptions: {
      radialBar: {
        startAngle: -135,
        endAngle: 135,
        hollow: {
          size: '60%',
          background: 'transparent',
        },
        track: {
          background: 'rgba(0,0,0,0.06)',
          strokeWidth: '100%',
        },
        dataLabels: {
          name: {
            show: true,
            offsetY: 20,
            fontSize: '12px',
            fontFamily: "'Inter', sans-serif",
            color: '#4B5563',
          },
          value: {
            show: true,
            offsetY: -10,
            fontSize: '24px',
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: '700',
            color: 'var(--text-primary)',
            formatter: () => `${pct}%`,
          },
        },
      },
    },
    colors: [color],
    labels: [label],
    stroke: { lineCap: 'round' },
    fill: { type: 'solid' },
  };

  return (
    <ReactApexChart
      type="radialBar"
      series={[pct]}
      options={options}
      height={240}
    />
  );
}
