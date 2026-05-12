import ReactApexChart from 'react-apexcharts';

const axisLabelStyle = {
  colors: '#4B5563',
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: '11px',
};

const gridOpts = {
  borderColor: 'rgba(0,0,0,0.06)',
  strokeDashArray: 4,
  xaxis: { lines: { show: false } },
};

export default function BarChart({
  data = [],
  categories = [],
  title,
  height = 280,
  color = '#0A0A0A',
  horizontal = false,
}) {
  const options = {
    chart: {
      type: 'bar',
      toolbar: { show: false },
      animations: { enabled: true, speed: 400 },
      fontFamily: "'Inter', sans-serif",
      background: 'transparent',
    },
    plotOptions: {
      bar: {
        horizontal,
        borderRadius: 4,
        columnWidth: '55%',
        barHeight: '60%',
      },
    },
    colors: [color],
    grid: gridOpts,
    xaxis: {
      categories,
      labels: { style: axisLabelStyle },
      axisBorder: { show: false },
      axisTicks:  { show: false },
    },
    yaxis: {
      labels: { style: axisLabelStyle },
    },
    tooltip: {
      theme: 'light',
      style: { fontFamily: "'Inter', sans-serif", fontSize: '12px' },
    },
    dataLabels: { enabled: false },
    states: {
      hover: { filter: { type: 'darken', value: 0.75 } },
    },
  };

  const series = [{ name: title ?? 'Value', data }];

  return (
    <div>
      {title && (
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>
          {title}
        </div>
      )}
      <ReactApexChart
        type="bar"
        series={series}
        options={options}
        height={height}
      />
    </div>
  );
}
