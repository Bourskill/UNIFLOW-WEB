// Íconos de línea, minimalistas — identifican cada sección y cada acción,
// para que se entienda mirando y no leyendo.
const TRAZOS = {
  subir: 'M12 16V4 M7 9l5-5 5 5 M4 20h16',
  prenda: 'M9 3Q12 5 15 3L18 6 15 9 15 20 9 20 9 9 6 6Z',
  pieza: 'M4 4h11l5 5v11H4z M15 4v5h5',
  diseno: 'M4 5h16v14H4z M4 15l4-4 3 3 5-6 4 5',
  producto: 'M13 3l8 8-9 9-8-8V4h8z M8.5 8.5h.01',
  pedido: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  mas: 'M12 5v14 M5 12h14',
  cerrar: 'M6 6l12 12 M18 6L6 18',
  copiar: 'M9 9h11v11H9z M5 15H4V4h11v1',
  pin: 'M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z M12 10h.01',
  paleta: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-.9-.7-1.4-.7-2.2 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4c0-4.7-4-8.6-9-8.6z M7.5 11h.01 M10 7h.01 M14.5 7h.01',
  tijera: 'M3 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M3 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M8.1 8.1L20 20 M8.1 15.9L20 4',
  espejo: 'M12 3v18 M8 7L4 12l4 5z M16 7l4 5-4 5z',
  basura: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  mover: 'M12 3v18 M3 12h18 M9 6l3-3 3 3 M9 18l3 3 3-3 M6 9l-3 3 3 3 M18 9l3 3-3 3',
  reset: 'M4 4v5h5 M5 9a8 8 0 1 1 1 7',
  aviso: 'M12 3L2 20h20z M12 10v4 M12 17h.01',
  lapiz: 'M4 20h4L19 9l-4-4L4 16z',
  regla: 'M3 15L15 3l6 6L9 21z M7 11l2 2 M10 8l2 2 M13 5l2 2',
  capas: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5',
  persona: 'M9 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M5 20c0-4 3-6 7-6s7 2 7 6',
  check: 'M5 12l5 5 9-10',
  lupa: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M21 21l-5-5',
  puntos: 'M5 12h.01 M12 12h.01 M19 12h.01',
  enlace: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  flecha: 'M5 12h14 M13 6l6 6-6 6',
  molde: 'M4 4h11l5 5v11H4z M8 13h8 M8 16h5',
};

export function Icono({ nombre, size = 16, className = '', grosor = 1.6 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={nombre === 'puntos' ? 3 : grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={'flex-none ' + className}
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
