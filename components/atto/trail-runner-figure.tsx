/** Silueta masculina de trail runner — gorra, remera y short Atto (perfil). */
export function TrailRunnerFigure({ frame }: { frame: "a" | "b" }) {
  if (frame === "a") {
    return (
      <g fill="currentColor">
        {/* Zancada A: pierna delantera flexionada */}
        <path d="M 20 1 C 26 0 30 1 32 3 L 30 6 C 25 4 18 3 12 4 L 4 2 C 0 0 -4 0 -8 2 L -10 0 C -6 -2 0 -2 6 -1 Z" />
        <path d="M 12 0 L 16 -16 C 18 -24 14 -30 8 -28 L 2 -14 L 8 -2 Z" />
        <path d="M 8 -28 L 22 -4 L 18 0 L 6 -16 Z" />
        <path d="M -8 2 L -4 -18 C -2 -26 4 -28 10 -22 L 14 -4 L 8 2 Z" />
        {/* Short */}
        <path d="M 0 -30 C -2 -34 4 -38 10 -38 L 16 -36 C 20 -34 18 -30 14 -28 L 2 -28 Z" />
        {/* Remera + hombros */}
        <path d="M 2 -28 C 0 -40 -2 -52 6 -58 L 14 -60 C 22 -56 24 -44 20 -30 Z" />
        <path d="M 8 -48 L 14 -48 L 13.5 -42 L 8.5 -42 Z" fill="#fff" opacity={0.25} />
        {/* Brazos */}
        <path d="M 6 -56 C 0 -50 -6 -46 -10 -50 L -8 -54 C -2 -52 4 -58 8 -60 Z" />
        <path d="M 18 -56 C 24 -52 30 -48 32 -44 L 28 -42 C 22 -46 16 -52 14 -58 Z" />
        {/* Cuello + cabeza */}
        <path d="M 8 -60 L 10 -66 L 16 -64 Z" />
        <ellipse cx={15} cy={-72} rx={7} ry={8.2} />
        {/* Gorra */}
        <path d="M 7 -78 C 11 -84 19 -84 25 -79 L 34 -76 C 26 -79 14 -79 7 -78Z" />
        <path d="M 25 -79 L 36 -75 L 34 -72 L 25 -75 Z" />
      </g>
    )
  }

  return (
    <g fill="currentColor">
      <path d="M 24 1 C 30 2 32 4 30 6 L 24 4 C 16 2 8 2 0 4 L -6 2 C -2 0 6 -1 14 0 Z" />
      <path d="M 14 0 L 20 -22 C 22 -28 18 -32 12 -28 L 4 -12 L 10 0 Z" />
      <path d="M 0 4 L 8 -20 C 12 -28 8 -32 2 -28 L -6 -10 L 0 4 Z" />
      <path d="M -6 2 L -14 -18 C -16 -26 -10 -30 -4 -24 L 2 -6 L -2 2 Z" />
      <path d="M 0 -30 C -2 -34 4 -38 10 -38 L 16 -36 C 20 -34 18 -30 14 -28 L 2 -28 Z" />
      <path d="M 2 -28 C 0 -40 -2 -52 6 -58 L 14 -60 C 22 -56 24 -44 20 -30 Z" />
      <path d="M 8 -48 L 14 -48 L 13.5 -42 L 8.5 -42 Z" fill="#fff" opacity={0.25} />
      <path d="M 18 -56 C 26 -54 32 -48 34 -42 L 30 -40 C 24 -44 18 -50 14 -56 Z" />
      <path d="M 6 -56 C 2 -62 -4 -68 -8 -64 L -4 -60 C 0 -58 4 -54 8 -58 Z" />
      <path d="M 8 -60 L 10 -66 L 16 -64 Z" />
      <ellipse cx={15} cy={-72} rx={7} ry={8.2} />
      <path d="M 7 -78 C 11 -84 19 -84 25 -79 L 34 -76 C 26 -79 14 -79 7 -78Z" />
      <path d="M 25 -79 L 36 -75 L 34 -72 L 25 -75 Z" />
    </g>
  )
}