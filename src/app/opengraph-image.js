import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const alt = 'BlinkBox, a vintage photobooth in your browser';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const INK = '#1c1026';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 120px 0 88px',
        color: INK,
        background: '#ffb0d8',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 132, fontWeight: 700, letterSpacing: -5 }}>BlinkBox</div>
        <div style={{ fontSize: 42, marginTop: 12 }}>Vintage photobooth, in your browser</div>
      </div>
      <div
        style={{
          width: 210,
          height: 520,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          padding: '14px 14px 52px',
          background: '#fff',
          border: `5px solid ${INK}`,
          boxShadow: `14px 16px 0 ${INK}`,
          transform: 'rotate(5deg)',
        }}
      >
        {['#ff4a2e', '#ffd92e', '#2c3bff'].map((color) => (
          <div key={color} style={{ flex: 1, display: 'flex', background: color }} />
        ))}
      </div>
    </div>,
    size,
  );
}
