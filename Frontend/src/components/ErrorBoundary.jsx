import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          minHeight: '100vh', background: '#F8F9FA', padding: 32,
          fontFamily: "'JetBrains Mono', monospace",
        }}>
          <div style={{
            background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12,
            padding: '32px 40px', maxWidth: 560, width: '100%',
            boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
          }}>
            <div style={{ fontSize: 11, color: '#DC2626', letterSpacing: '0.08em', marginBottom: 12 }}>
              RENDER ERROR
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#0F172A', margin: '0 0 8px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Something went wrong
            </h2>
            <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 20px', lineHeight: 1.6, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              A rendering error occurred. Check the browser console for details.
            </p>
            <pre style={{
              background: '#F1F5F9', border: '1px solid #E2E8F0', borderRadius: 8,
              padding: '12px 16px', fontSize: 11, color: '#DC2626',
              overflow: 'auto', maxHeight: 200, lineHeight: 1.5, margin: '0 0 20px',
              whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            }}>
              {this.state.error?.message || String(this.state.error)}
            </pre>
            <button
              onClick={() => { this.setState({ hasError: false, error: null }); window.location.href = '/app/dashboard'; }}
              style={{
                background: '#0A0A0A', color: '#FFFFFF', border: 'none', borderRadius: 8,
                padding: '10px 20px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                fontFamily: "'Plus Jakarta Sans', sans-serif",
              }}
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
