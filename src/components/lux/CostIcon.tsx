// Fine gold line drawings for the six costs. Lines draw themselves in when their card is revealed (.draw in globals.css).
const PATHS: Record<string, string[]> = {
  price: ["M10 34h28v-8l-6-10H16l-6 10z", "M10 26h28", "M15 38a3 3 0 1 0 0-.1M33 38a3 3 0 1 0 0-.1", "M24 6v6M21 9h6"],
  fuel: ["M12 40V10a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v30z", "M10 40h20", "M15 13h10v8H15z", "M28 18h4l4 5v12a3 3 0 0 1-6 0v-6h-2"],
  insurance: ["M24 6l14 5v10c0 9-6 16-14 19C16 37 10 30 10 21V11z", "M18 23l4 4 8-9"],
  maintenance: ["M30 8a8 8 0 0 0-9 11L9 31a3 3 0 0 0 4 4l12-12a8 8 0 0 0 11-9l-5 5-4-1-1-4z"],
  tires: ["M24 6a18 18 0 1 0 .1 0", "M24 15a9 9 0 1 0 .1 0", "M24 6v9M24 33v9M6 24h9M33 24h9"],
  resale: ["M8 24L24 8h14v14L22 38z", "M32 14a2 2 0 1 0 .1 0", "M18 25l6 6"],
};

export function CostIcon({ name, className = "h-12 w-12" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`draw text-accent ${className}`} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name].map((d) => (
        <path key={d} d={d} pathLength={1} />
      ))}
    </svg>
  );
}
