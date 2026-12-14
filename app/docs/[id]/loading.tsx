export default function Loading() {
  return (
    <div className="desk" aria-busy="true" aria-label="Loading document">
      <section>
        <div className="sk" style={{ width: 520, maxWidth: '100%', height: 44, borderRadius: 999, margin: '0 auto 22px' }} />
        <div className="sheet">
          <div className="sk" style={{ width: '55%', height: 40 }} />
          <div className="sk" style={{ width: '35%', height: 12, margin: '14px 0 40px' }} />
          {[90, 80, 95, 60].map((w, i) => <div key={i} className="sk" style={{ width: `${w}%`, height: 14, margin: '12px 0' }} />)}
        </div>
      </section>
      <aside><div className="sk sk-card" style={{ aspectRatio: 'auto', height: 320 }} /></aside>
    </div>
  );
}
