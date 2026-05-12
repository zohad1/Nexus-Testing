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

export default function AreaChart({
  data = [],
  categories = [],
  title,
  height = 280,
  color = '#0A0A0A',
  showGrid = true,
}) {
  const options = {
    chart: {
      type: 'area',
      toolbar: { show: false },
      animations: { enabled: true, speed: 400 },
      fontFamily: "'Inter', sans-serif",
      background: 'transparent',
    },
    stroke: {
      curve: 'smooth',
      width: 2,
      colors: [color],
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.15,
        opacityTo: 0.01,
        stops: [0, 100],
      },
    },
    colors: [color],
    grid: showGrid ? gridOpts : { show: false },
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
    markers: { size: 0 },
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
        type="area"
        series={series}
        options={options}
        height={height}
      />
    </div>
  );
}
