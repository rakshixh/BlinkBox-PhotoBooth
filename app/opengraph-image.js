import { ImageResponse } from 'next/og';

export const alt = 'BlinkBox Photo Booth, vintage photo keepsakes made on your device';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '72px 88px',
          color: '#282621',
          background: '#f4f0e8',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 650 }}>
          <div style={{ color: '#b9543c', fontSize: 22, letterSpacing: 4, marginBottom: 28 }}>
            YOUR LITTLE MEMORY MACHINE
          </div>
          <div style={{ fontSize: 76, fontWeight: 600, lineHeight: 1.04 }}>One blink.</div>
          <div style={{ color: '#b9543c', fontSize: 76, fontStyle: 'italic', lineHeight: 1.04 }}>
            A forever thing.
          </div>
          <div style={{ color: '#6d685e', fontFamily: 'Arial, sans-serif', fontSize: 24, marginTop: 32 }}>
            Make vintage photo keepsakes on your device.
          </div>
        </div>
        <div
          style={{
            width: 250,
            height: 480,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            padding: 18,
            background: '#fffdf8',
            border: '1px solid #d8d0c1',
            boxShadow: '0 15px 32px rgba(53,45,35,.18)',
            transform: 'rotate(3deg)',
          }}
        >
          {['#c58361', '#687b70', '#bd8d62'].map((color, index) => (
            <div
              key={index}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#f4e9d4',
                background: `linear-gradient(135deg, ${color}, #d9b18b 55%, #707c69)`,
                fontSize: 42,
                fontStyle: 'italic',
              }}
            >
              BX
            </div>
          ))}
          <div style={{ height: 20, display: 'flex', justifyContent: 'center', color: '#756a5e', fontSize: 13 }}>
            BLINKBOX · MEMORY NO. 01
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
