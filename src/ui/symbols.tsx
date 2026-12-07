// Equipment symbols drawn after ISO 10628-2 (outline drawings, 60×44 box): vessels with elliptical heads,
// cone-roof tanks, shell-and-tube exchangers, centrifugal pumps, compressors, tray columns, off-sheet connectors.
// Shared by the interactive PFD (React Flow) and the static SVG used in reports and draw.io export.

export const SYMBOL_LABEL: Record<string, string> = {
  feed: 'Feed / supply', tank: 'Storage tank', silo: 'Silo / hopper', pump: 'Pump', compressor: 'Compressor', reactor: 'Reactor', column: 'Column',
  hx: 'Heat exchanger', furnace: 'Furnace / fired heater', separator: 'Separator / vessel', filter: 'Filter', dryer: 'Dryer', mixer: 'Mixer / agitated vessel',
  extruder: 'Extruder', conveyor: 'Conveyor', electrolyser: 'Electrolyser', membrane: 'Membrane unit', pv: 'PV array', inverter: 'Inverter / transformer',
  grid: 'Grid connection', cooler: 'Cooler / chiller', package: 'Packaging', product: 'Product / dispatch', utility: 'Utility', waste: 'Waste / effluent',
  greenhouse: 'Greenhouse', process: 'Process step', customer: 'Customer', storage: 'Warehouse / store', press: 'Press', crusher: 'Crusher / shredder', truck: 'Truck / logistics',
};

/** SVG markup (string) for a symbol, drawn with `stroke` colour, for export. */
export function symbolSvg(kind: string, stroke = '#1c2430', fill = 'none'): string {
  const s = `stroke="${stroke}" stroke-width="1.6" fill="${fill}" stroke-linejoin="round" stroke-linecap="round"`;
  const f2 = `stroke="${stroke}" stroke-width="1.2" fill="none" stroke-linecap="round"`;
  switch (kind) {
    case 'tank': // atmospheric storage tank, cone roof (ISO 10628 B.1)
      return `<path ${s} d="M12 14 L30 6 L48 14 V40 H12 Z"/><path ${f2} d="M12 14 H48"/>`;
    case 'silo': // silo with conical bottom
      return `<path ${s} d="M16 6 a14 3 0 0 1 28 0 V26 L34 38 H26 L16 26 Z"/><path ${f2} d="M16 26 H44"/>`;
    case 'pump': // centrifugal pump
      return `<circle ${s} cx="28" cy="22" r="12"/><path ${s} d="M28 10 H46"/><path ${s} d="M20 31 L16 40 H40 L36 31"/>`;
    case 'compressor': // compressor: circle with converging lines
      return `<circle ${s} cx="30" cy="22" r="15"/><path ${s} d="M17.5 14 L42.5 18 M17.5 30 L42.5 26"/>`;
    case 'reactor': // vertical vessel, 2:1 heads, catalyst bed
      return `<path ${s} d="M20 10 a10 5 0 0 1 20 0 V34 a10 5 0 0 1 -20 0 Z"/><path ${f2} d="M20 16 H40 M20 28 H40 M20 16 L40 28 M40 16 L20 28"/><path ${s} d="M30 0 V5"/>`;
    case 'column': // distillation/absorption column with trays
      return `<path ${s} d="M23 6 a7 4 0 0 1 14 0 V38 a7 4 0 0 1 -14 0 Z"/><path ${f2} d="M23 12 H33 M27 17 H37 M23 22 H33 M27 27 H37 M23 32 H33"/>`;
    case 'hx': // shell-and-tube heat exchanger
      return `<path ${s} d="M10 14 H46 a6 8 0 0 1 0 16 H10 Z"/><path ${f2} d="M14 14 V30 M14 18 H44 M14 22 H44 M14 26 H44"/><path ${s} d="M22 8 V14 M38 30 V36"/>`;
    case 'furnace': // fired heater
      return `<path ${s} d="M14 40 V16 L22 8 H38 L46 16 V40 Z"/><path ${s} d="M26 6 V2 M34 6 V2"/><path ${f2} d="M24 36 q6 -12 6 -4 q4 -8 6 4"/>`;
    case 'separator': // horizontal pressure vessel with elliptical heads
      return `<path ${s} d="M16 12 H44 a8 10 0 0 1 0 20 H16 a8 10 0 0 1 0 -20 Z"/><path ${f2} d="M22 12 V32"/><path ${s} d="M30 32 V38"/>`;
    case 'filter':
      return `<path ${s} d="M18 6 a12 4 0 0 1 24 0 V36 a12 4 0 0 1 -24 0 Z"/><path ${f2} d="M18 20 H42" stroke-dasharray="3 2"/>`;
    case 'dryer': // rotary dryer
      return `<path ${s} d="M8 14 L52 18 V30 L8 26 Z"/><circle ${s} cx="18" cy="34" r="3"/><circle ${s} cx="42" cy="36" r="3"/>`;
    case 'mixer': // agitated vessel
      return `<path ${s} d="M16 10 V32 a14 6 0 0 0 28 0 V10 Z"/><path ${s} d="M30 2 V30 M23 30 H37"/><path ${s} d="M24 26 l6 4 l6 -4"/>`;
    case 'extruder':
      return `<path ${s} d="M6 18 H44 L54 22 L44 26 H6 Z"/><path ${s} d="M14 6 H26 L23 18 H17 Z"/><path ${f2} d="M10 22 q3 -3 6 0 t6 0 t6 0 t6 0 t6 0"/>`;
    case 'conveyor':
      return `<rect ${s} x="6" y="18" width="48" height="10" rx="5"/><circle ${s} cx="11" cy="23" r="3.5"/><circle ${s} cx="49" cy="23" r="3.5"/>`;
    case 'electrolyser': // cell stack with electrodes and DC supply
      return `<rect ${s} x="10" y="12" width="40" height="26" rx="2"/><path ${f2} d="M16 12 V38 M22 12 V38 M28 12 V38 M34 12 V38 M40 12 V38 M46 12 V38"/><path ${s} d="M18 12 V4 H24 M42 12 V4 H36"/><path ${f2} d="M20 4 h2 m-1 -1 v2 M38 4 h2"/>`;
    case 'membrane':
      return `<rect ${s} x="8" y="12" width="44" height="20" rx="3"/><path ${s} d="M8 32 L52 12"/>`;
    case 'pv':
      return `<path ${s} d="M8 34 l8 -24 h36 l-8 24 z"/><path ${f2} d="M12 22 h36 M26 10 l-6 24 M38 10 l-6 24"/>`;
    case 'inverter':
      return `<rect ${s} x="12" y="8" width="36" height="28"/><path ${s} d="M12 36 L48 8"/><path ${f2} d="M17 16 h9 M32 28 q3 -4 6 0 t6 0"/>`;
    case 'grid':
      return `<path ${s} d="M30 4 l-12 36 M30 4 l12 36 M20 16 h20 M16 28 h28"/>`;
    case 'cooler': // air cooler / chiller
      return `<rect ${s} x="10" y="14" width="40" height="18"/><path ${f2} d="M14 23 H46"/><circle ${s} cx="30" cy="8" r="5"/><path ${f2} d="M25 8 H35 M30 3 V13"/>`;
    case 'package':
      return `<path ${s} d="M12 14 l18 -8 l18 8 v18 l-18 8 l-18 -8 z M12 14 l18 8 l18 -8 M30 22 v18"/>`;
    case 'product': // off-sheet connector (outgoing)
      return `<path ${s} d="M10 12 h30 l10 10 l-10 10 h-30 z"/>`;
    case 'feed': // off-sheet connector (incoming)
      return `<path ${s} d="M20 12 h30 v20 h-30 l-10 -10 z"/>`;
    case 'utility':
      return `<circle ${s} cx="30" cy="22" r="13"/><path ${s} d="M24 22 h12 M30 16 v12"/>`;
    case 'waste':
      return `<path ${s} d="M16 10 h28 l-4 30 h-20 z M12 10 h36"/><path ${f2} d="M24 16 v18 M36 16 v18"/>`;
    case 'greenhouse':
      return `<path ${s} d="M8 40 v-20 q22 -20 44 0 v20 z"/><path ${f2} d="M30 6 v34 M8 28 h44"/>`;
    case 'customer':
      return `<circle ${s} cx="30" cy="12" r="7"/><path ${s} d="M16 40 q0 -18 14 -18 q14 0 14 18 z"/>`;
    case 'storage':
      return `<path ${s} d="M8 40 v-22 l22 -12 l22 12 v22 z"/><path ${f2} d="M20 40 v-12 h20 v12"/>`;
    case 'press':
      return `<rect ${s} x="14" y="4" width="32" height="8"/><path ${s} d="M30 12 v10 M18 22 h24 v6 h-24 z M10 40 h40 v-8 h-40 z"/>`;
    case 'crusher':
      return `<path ${s} d="M12 6 h36 l-8 18 h-20 z"/><circle ${s} cx="24" cy="32" r="7"/><circle ${s} cx="36" cy="32" r="7"/>`;
    case 'truck':
      return `<path ${s} d="M6 12 h30 v20 h-30 z M36 18 h10 l8 8 v6 h-18 z"/><circle ${s} cx="16" cy="36" r="4"/><circle ${s} cx="44" cy="36" r="4"/>`;
    default:
      return `<rect ${s} x="8" y="8" width="44" height="28" rx="4"/>`;
  }
}

export function SymbolIcon({ kind, size = 60 }: { kind: string; size?: number }) {
  return <svg width={size} height={(size * 44) / 60} viewBox="0 0 60 44" aria-hidden dangerouslySetInnerHTML={{ __html: symbolSvg(kind, 'currentColor') }} />;
}
