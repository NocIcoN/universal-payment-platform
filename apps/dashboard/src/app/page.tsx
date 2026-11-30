export default function Home() {
  return (
    <main style={{ maxWidth: 960, margin: '64px auto', padding: 24 }}>
      <p style={{ color: '#64748b', fontSize: 12, letterSpacing: 2 }}>UNIVERSAL PAYMENT PLATFORM</p>
      <h1>Dashboard foundation</h1>
      <p>Phase 0 scaffold is running. Merchant and Super Admin experiences will be built as separate role-protected areas.</p>
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16, marginTop: 32 }}>
        {['API foundation', 'Database foundation', 'Queue foundation'].map((item) => (
          <div key={item} style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
            <strong>{item}</strong>
            <p style={{ color: '#64748b', fontSize: 13 }}>Ready for Phase 1 implementation</p>
          </div>
        ))}
      </section>
    </main>
  );
}
