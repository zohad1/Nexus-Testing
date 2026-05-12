const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src', 'pages', 'PortfolioManagerDashboard.jsx');
let content = fs.readFileSync(filePath, 'utf8');

// Remove the entire broken options block and replace with clean one
const bad = /options=\{\{[\s\S]*?rightPriceScale:\s*\{[\s\S]*?tickMarkFormatter:[\s\S]*?\},\s*timeScale:\s*\{[\s\S]*?\},\s*grid:\s*\{[\s\S]*?\}\s*\}\}/;

const replacement = [
  'options={{',
  '            rightPriceScale: { visible: true, borderVisible: false },',
  '            timeScale: { borderVisible: false, timeVisible: true },',
  '            grid: {',
  "              vertLines: { visible: false },",
  "              horzLines: { color: 'rgba(0,0,0,0.06)', style: 1 },",
  '            },',
  '          }}'
].join('\n');

const newContent = content.replace(bad, replacement);

if (newContent === content) {
  console.error('Pattern not matched! No replacement made.');
  process.exit(1);
}

fs.writeFileSync(filePath, newContent);
console.log('Done. Replaced broken options block.');
