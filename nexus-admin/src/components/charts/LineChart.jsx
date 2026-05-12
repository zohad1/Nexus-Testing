import ReactApexChart from 'react-apexcharts';

const DEFAULT_COLORS = ['#0A0A0A', '#4B5563', '#16A34A', '#DC2626'];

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

export default function LineChart({
  series = [],
  categories = [],
  title,
  height = 280,
  colors,
}) {
  const options = {
    chart: {
      type: 'line',
      toolbar: { show: false },
      animations: { enabled: true, speed: 400 },
      fontFamily: "'Inter', sans-serif",
      background: 'transparent',
    },
    colors: colors ?? DEFAULT_COLORS,
    stroke: {
      curve: 'smooth',
      width: 2,
    },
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
    markers: {
      size: 0,
      hover: { size: 5 },
    },
    legend: {
      position: 'top',
      horizontalAlign: 'right',
      fontFamily: "'Inter', sans-serif",
      fontSize: '12px',
      labels: { colors: '#4B5563' },
      markers: { size: 8, offsetX: -2 },
    },
    tooltip: {
      theme: 'light',
      shared: true,
      intersect: false,
      style: { fontFamily: "'Inter', sans-serif", fontSize: '12px' },
    },
    dataLabels: { enabled: false },
  };

  return (
    <div>
      {title && (
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>
          {title}
        </div>
      )}
      <ReactApexChart
        type="line"
        series={series}
        options={options}
        height={height}
      />
    </div>
  );
}
