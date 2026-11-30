import { useEffect, useMemo, useState } from 'react';
import { Boton, Select, Aviso } from './ui.jsx';
import { emparejarPiezas } from '../utilidades/enlacePrendas.js';
import { Icono } from './Icono.jsx';

// "Heredar de otra prenda": las zonas (y si se quiere el diseño) de cada
// pieza de una prenda pasan a la pieza equivalente de otra de la misma
// producción -- FRENTE con FRENTE, ESPALDA con ESPALDA --, ENLAZADAS: mover
// o agrandar una zona en una cambia la otra (utilidades/enlacePrendas.js).
//
// prendas: [{ id, nombre, piezas: [{ clave, rol }] }]
// onHeredar(pares {claveDestino: claveOrigen}, conDiseno) → { zonas, piezasDiseno }
// que: 'prenda' o 'conjunto' (las mismas cuentas: un conjunto es la suma de sus piezas).
export function PanelHeredarPrenda({ prendas, hayDiseno, onHeredar, que = 'prenda' }) {
  const [abierto, setAbierto] = useState(false);
  const [origenId, setOrigenId] = useState(prendas[0]?.id || '');
  const [destinoId, setDestinoId] = useState(prendas[prendas.length - 1]?.id || '');
  const [pares, setPares] = useState({});
  const [conDiseno, setConDiseno] = useState(true);
  const [trabajando, setTrabajando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);

  const origen = prendas.find((p) => p.id === origenId);
  const destino = prendas.find((p) => p.id === destinoId);
  const firma = (origen?.piezas || []).map((p) => p.clave).join('|') + '>' + (destino?.piezas || []).map((p) => p.clave).join('|');
  const sugeridos = useMemo(() => (origen && destino && origen.id !== destino.id ? emparejarPiezas(origen.piezas, destino.piezas) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [firma]);
  useEffect(() => { setPares(sugeridos); setResultado(null); }, [sugeridos]);
  // Si se saca una prenda de la producción, que no quede elegida.
  useEffect(() => {
    if (!prendas.some((p) => p.id === origenId)) setOrigenId(prendas[0]?.id || '');
    if (!prendas.some((p) => p.id === destinoId)) setDestinoId(prendas[prendas.length - 1]?.id || '');
  }, [prendas, origenId, destinoId]);

  if (prendas.length < 2) return null;
  const cuantos = Object.values(pares).filter(Boolean).length;

  async function heredar() {
    setTrabajando(true);
    setError(null);
    try {
      setResultado(await onHeredar(pares, conDiseno && hayDiseno));
    } catch (e) {
      setError('No se pudo copiar: ' + e.message);
    } finally {
      setTrabajando(false);
    }
  }

  if (!abierto) {
    return (
      <div>
        <Boton type="button" variante="secundario" tamano="sm" className="gap-1.5" onClick={() => setAbierto(true)}
          title={'Copia el diseño y las zonas de cada pieza a su pieza igual en otro ' + que + ', enlazadas: lo que cambies en una cambia en la otra'}>
          <Icono nombre="copiar" size={14} /> {que === 'prenda' ? 'Copiar diseño de una prenda a otra' : 'Copiar diseño de un conjunto a otro'}
        </Boton>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-border bg-surface-muted/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Icono nombre="copiar" size={16} className="text-primary" />
        <span className="text-sm font-medium text-foreground">Copiar diseño y zonas</span>
        <span className="flex items-center gap-1 text-xs text-faint-foreground" title="Quedan enlazadas: lo que muevas o agrandes en una cambia en la otra (se puede desenlazar cada zona)">
          <Icono nombre="enlace" size={12} /> enlazadas
        </span>
        <button type="button" aria-label="Cerrar" className="ml-auto rounded px-2 text-faint-foreground hover:bg-surface-muted" onClick={() => setAbierto(false)}>×</button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-faint-foreground">De</span>
        <Select className="h-8 max-w-[220px]" aria-label={'Copiar desde este ' + que} value={origenId} onChange={(e) => setOrigenId(e.target.value)}>
          {prendas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </Select>
        <Icono nombre="flecha" size={16} className="text-faint-foreground" />
        <Select className="h-8 max-w-[220px]" aria-label={'Copiar a este ' + que} value={destinoId} onChange={(e) => setDestinoId(e.target.value)}>
          {prendas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </Select>
      </div>
      {origen && destino && origen.id === destino.id ? (
        <p className="mt-2 text-xs text-faint-foreground">Elegí dos distintos.</p>
      ) : destino && (
        <>
          <div className="mt-2 grid max-w-xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 text-sm">
            {destino.piezas.map((d) => (
              <div key={d.clave} className="contents">
                <Select className="h-8" aria-label={'Pieza de origen para ' + d.rol} value={pares[d.clave] || ''}
                  onChange={(e) => setPares((prev) => ({ ...prev, [d.clave]: e.target.value || null }))}>
                  <option value="">— Nada —</option>
                  {origen.piezas.map((o) => <option key={o.clave} value={o.clave}>{o.rol}</option>)}
                </Select>
                <Icono nombre="flecha" size={14} className="text-faint-foreground" />
                <span className="truncate">{d.rol}</span>
              </div>
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={conDiseno && hayDiseno} disabled={!hayDiseno} onChange={(e) => setConDiseno(e.target.checked)} />
            También la imagen de cada pieza
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Boton type="button" variante="primario" tamano="sm" disabled={!cuantos || trabajando} onClick={heredar}>
              {trabajando ? 'Copiando…' : 'Copiar y enlazar' + (cuantos ? ' (' + cuantos + (cuantos === 1 ? ' pieza)' : ' piezas)') : '')}
            </Boton>
            {resultado && (
              <span className="flex items-center gap-1 text-xs text-emerald-400">
                <Icono nombre="check" size={14} />
                {resultado.zonas ? resultado.zonas + (resultado.zonas === 1 ? ' zona nueva' : ' zonas nuevas') : 'Las zonas ya estaban copiadas'}
                {resultado.piezasDiseno ? ' · imagen en ' + resultado.piezasDiseno + (resultado.piezasDiseno === 1 ? ' pieza' : ' piezas') : ''}
              </span>
            )}
          </div>
          {error && <Aviso tono="error">{error}</Aviso>}
        </>
      )}
    </div>
  );
}
