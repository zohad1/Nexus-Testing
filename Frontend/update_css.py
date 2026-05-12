import re
import os

filepath = r'C:\Users\O M E N\OneDrive\Desktop\nexus-frontend\nexus-frontend\src\index.css'
with open(filepath, 'r', encoding='utf-8') as f:
    css = f.read()

# Fonts
css = re.sub(r"@import url\('https://fonts.googleapis.com/css2\?family=Syne.*?swap'\);", 
             "@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&display=swap');", css)
css = re.sub(r"'Syne',\s*sans-serif", "'Plus Jakarta Sans', sans-serif", css)
css = re.sub(r"'DM Sans',\s*sans-serif", "'Plus Jakarta Sans', sans-serif", css)

# Variables
var_replacements = {
    '--bg-base:': '      #FFFFFF;',
    '--bg-surface:': '   #F8F9FA;',
    '--bg-elevated:': '  #FFFFFF;',
    '--bg-hover:': '     #F1F5F9;',
    '--bg-active:': '    #E2E8F0;',
    '--border-subtle:': ' #E2E8F0;',
    '--border-base:': '   #E2E8F0;',
    '--border-strong:': ' #CBD5E1;',
    '--border-focus:': '  #94A3B8;',
    '--text-primary:': '   #0F172A;',
    '--text-secondary:': ' #64748B;',
    '--text-muted:': '     #94A3B8;',
    '--text-disabled:': '  #CBD5E1;',
    '--positive:': '        #059669;',
    '--negative:': '        #DC2626;',
    '--warning:': '        #f97316;',
    '--critical:': '       #DC2626;',
    '--accent:': '        #3B82F6;',
    '--accent-blue:': '        #3B82F6;',
    '--accent-blue-bright:': ' #2563EB;',
    '--accent-cyan:': '        #06B6D4;',
    '--accent-green:': '       #059669;',
    '--accent-amber:': '       #f97316;',
    '--accent-red:': '         #DC2626;',
    '--bg-primary:': '         #FFFFFF;',
    '--bg-secondary:': '       #F8F9FA;',
    '--bg-card:': '            #F8F9FA;',
    '--border-active:': '      #E2E8F0;',
    '--radius-sm:': ' 2px;',
    '--radius-md:': ' 2px;',
    '--radius-lg:': ' 2px;',
}

for var, val in var_replacements.items():
    css = re.sub(var + r'.*?;', var + val, css)

# Border Radius fixes (no heavily rounded cards, 100px -> 2px unless it is 50% for circles)
css = re.sub(r'border-radius:\s*[0-9]+px;', 'border-radius: 2px;', css)

# Shadow fixes (subtle elevation, shadow-swiss)
# Exclude pulse animations which usually contain 0 0 0 ...
shadow_swiss = '0 4px 20px -2px rgba(15, 23, 42, 0.05)'
css = re.sub(r'box-shadow:\s*(?!.*0 0 0).*?;', f'box-shadow: {shadow_swiss};', css)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(css)
print('CSS updated successfully.')
