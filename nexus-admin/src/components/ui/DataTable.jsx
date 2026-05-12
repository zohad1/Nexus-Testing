import { useState } from 'react';
import { motion } from 'framer-motion';
import EmptyState from './EmptyState';
import { FileText } from 'lucide-react';

function SkeletonRow({ cols }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} style={{ padding: '14px 16px' }}>
          <div style={{
            height: 12, borderRadius: 4,
            background: 'linear-gradient(90deg, var(--bg-elevated) 25%, var(--bg-hover) 50%, var(--bg-elevated) 75%)',
            backgroundSize: '200% 100%',
            animation: 'shimmer 1.4s ease-in-out infinite',
            width: '70%',
          }} />
        </td>
      ))}
    </tr>
  );
}

export default function DataTable({ columns = [], data = [], onRowClick, loading = false, emptyMessage = 'No data available' }) {
  const [hoveredRow, setHoveredRow] = useState(null);

  return (
    <>
      <style>{`@keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }`}</style>
      <div style={{ background: '#FFFFFF', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                {columns.map(col => (
                  <th key={col.key} style={{ padding: '10px 16px', textAlign: col.align ?? 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap', width: col.width }}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={columns.length} />)
              ) : data.length === 0 ? (
                <tr><td colSpan={columns.length}><EmptyState icon={FileText} title={emptyMessage} /></td></tr>
              ) : (
                data.map((row, rowIdx) => (
                  <motion.tr
                    key={row.id ?? rowIdx}
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: rowIdx * 0.025 }}
                    onClick={() => onRowClick?.(row)}
                    onMouseEnter={() => setHoveredRow(rowIdx)}
                    onMouseLeave={() => setHoveredRow(null)}
                    style={{ borderBottom: '1px solid var(--border-subtle)', background: hoveredRow === rowIdx ? 'var(--bg-surface)' : '#FFFFFF', cursor: onRowClick ? 'pointer' : 'default', transition: 'background 0.1s', height: 52 }}
                  >
                    {columns.map(col => (
                      <td key={col.key} style={{ padding: '0 16px', fontSize: 13, color: 'var(--text-primary)', textAlign: col.align ?? 'left', whiteSpace: 'nowrap' }}>
                        {col.render ? col.render(row[col.key], row) : row[col.key]}
                      </td>
                    ))}
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
