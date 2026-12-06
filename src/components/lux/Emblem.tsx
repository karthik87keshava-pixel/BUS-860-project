// The Fairdrive mark: a small watch dial with one needle, drawn in fine gold lines.
const r2 = (n: number) => Math.round(n * 100) / 100;

export function Emblem({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none" stroke="currentColor">
      <circle cx="16" cy="16" r="14.5" strokeWidth="0.9" />
      <circle cx="16" cy="16" r="11.5" strokeWidth="0.5" opacity="0.6" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        const r1 = i % 3 === 0 ? 8.6 : 9.8;
        return <line key={i} x1={r2(16 + Math.sin(a) * r1)} y1={r2(16 - Math.cos(a) * r1)} x2={r2(16 + Math.sin(a) * 11)} y2={r2(16 - Math.cos(a) * 11)} strokeWidth={i % 3 === 0 ? 1 : 0.6} />;
      })}
      <line x1="16" y1="16" x2="21.5" y2="9.5" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="16" cy="16" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}
