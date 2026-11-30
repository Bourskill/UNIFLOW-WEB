import { useState } from 'react';
import { Icono } from './Icono.jsx';
import { MiniPieza, tallaDeMuestra } from './TarjetaProduccion.jsx';
import { geometriaParaAnclaje } from '../utilidades/geometriaAnclaje.js';
import { ordenarTallasNatural } from '../constantes.js';

// Qué lleva la producción, a la vista: cada CONJUNTO (adulto, niño, dama...)
// es una tarjeta con el dibujo de sus prendas y sus tallas. En el pedido,
// cada jugador va con un conjunto y salen solo esas prendas, en esas tallas.
// Sin conjuntos hay una sola tarjeta con todas las prendas.
//
// Reemplaza a la fila de chips de prendas + PanelConjuntos + los botones
// "+ Pieza a ...": todo se hace desde los dibujos de las prendas.

const nuevoId = () => 'C' + Math.random().toString(36).slice(2, 8);

function MiniLibreria({ grupo, piezas }) {
  const dibujos = (grupo.piezas || []).slice(0, 2).map((gp) => {
    const p = piezas.find((x) => x.id === gp.piezaId);
    const t = tallaDeMuestra(p);
    return p && t ? { clave: gp.rol, geo: geometriaParaAnclaje(p, t) } : null;
  }).filter((d) => d?.geo);
  return <Dibujos dibujos={dibujos} />;
}

function Dibujos({ dibujos }) {
  if (!dibujos.length) return <Icono nombre="prenda" size={28} className="text-faint-foreground" />;
  return (
    <span className="flex h-full w-full items-center justify-center gap-1">
      {dibujos.slice(0, 2).map((d) => (
        <span key={d.clave} className="flex h-full min-w-0 flex-1 items-center justify-center"><MiniPieza geo={d.geo} imagen={d.imagen} fondo={d.fondo} /></span>
      ))}
    </span>
  );
}

function BotonIcono({ icono, titulo, onClick, peligro = false, className = '' }) {
  return (
    <button type="button" title={titulo} aria-label={titulo} onClick={onClick}
      className={'flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface shadow-sm transition-colors ' +
        (peligro ? 'text-faint-foreground hover:border-danger hover:text-danger' : 'text-muted-foreground hover:border-primary hover:text-primary') + ' ' + className}>
      <Icono nombre={icono} size={14} />
    </button>
  );
}

// Una prenda como dibujo: clic = verla en el visor; al pasar el mouse,
// sumarle piezas o sacarla.
function TarjetaPrenda({ grupo, dibujos, onElegir, onSumarPieza, onQuitar, tituloQuitar, mover }) {
  return (
    <div className="group relative flex w-28 flex-col items-center gap-1">
      <button type="button" onClick={onElegir} title={'Ver «' + grupo.nombre + '»'}
        className="flex h-24 w-28 items-center justify-center rounded-xl border border-border bg-surface-muted p-2 transition-colors hover:border-primary">
        <Dibujos dibujos={dibujos} />
      </button>
      <span className="line-clamp-2 w-full text-center text-[11px] leading-tight text-muted-foreground" title={grupo.nombre}>{grupo.nombre}</span>
      <span className="absolute -right-2 -top-2 flex gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <BotonIcono icono="pieza" titulo={'Sumar piezas a «' + grupo.nombre + '»'} onClick={onSumarPieza} />
        <BotonIcono icono="cerrar" titulo={tituloQuitar} onClick={onQuitar} peligro />
      </span>
      {mover}
    </div>
  );
}

// Elegir una prenda de la Biblioteca: buscador + dibujos.
function ElegirPrenda({ grupos, piezas, excluir, onElegir, onCerrar }) {
  const [q, setQ] = useState('');
  const lista = grupos.filter((g) => !excluir.includes(g.id) && (!q.trim() || g.nombre.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <div className="mt-3 rounded-xl border border-primary/40 bg-surface p-3">
      <div className="flex items-center gap-2">
        <Icono nombre="lupa" className="text-faint-foreground" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar prenda…" aria-label="Buscar prenda"
          className="h-8 flex-1 rounded-md border border-border bg-surface px-2 text-sm text-foreground outline-none focus:border-primary" />
        <BotonIcono icono="cerrar" titulo="Cerrar" onClick={onCerrar} />
      </div>
      <div className="mt-3 flex max-h-72 flex-wrap gap-3 overflow-y-auto">
        {lista.length === 0 && <span className="text-xs text-faint-foreground">No hay prendas con ese nombre.</span>}
        {lista.map((g) => (
          <button key={g.id} type="button" onClick={() => onElegir(g.id)} title={'Sumar «' + g.nombre + '»'}
            className="flex w-24 flex-col items-center gap-1 rounded-lg p-1 hover:bg-primary-soft">
            <span className="flex h-20 w-24 items-center justify-center rounded-lg border border-border bg-surface-muted p-1.5"><MiniLibreria grupo={g} piezas={piezas} /></span>
            <span className="line-clamp-2 text-center text-[11px] leading-tight text-muted-foreground">{g.nombre}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Tallas({ tallas }) {
  if (!tallas) return null;
  if (!tallas.length) {
    return (
      <span className="flex items-center gap-1 text-xs text-danger" title="Las prendas de este conjunto no tienen ninguna talla en común: no sale en el pedido">
        <Icono nombre="aviso" size={14} /> sin tallas en común
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-1" title="Tallas en que sale este conjunto">
      <Icono nombre="regla" size={14} className="text-faint-foreground" />
      {ordenarTallasNatural(tallas).map((t) => (
        <span key={t} className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{t.toUpperCase()}</span>
      ))}
    </span>
  );
}

export function PanelPrendas({ grupos, grupoIds, conjuntos, onCambiarConjuntos, onAlternarGrupo, piezas, miniaturasDe, tallasDe, onElegirPrenda, renderSumarPieza, heredar }) {
  const [eligiendoEn, setEligiendoEn] = useState(null); // id de conjunto, o '*' sin conjuntos
  const [sumandoPieza, setSumandoPieza] = useState(null); // grupoId
  const conConjuntos = conjuntos.length > 0;
  const grupoDe = (id) => grupos.find((g) => g.id === id);
  const enAlguno = new Set(conjuntos.flatMap((c) => c.grupoIds || []));
  const sueltas = conConjuntos ? grupoIds.filter((id) => !enAlguno.has(id)) : [];

  const cambiar = (id, cambios) => onCambiarConjuntos(conjuntos.map((c) => (c.id === id ? { ...c, ...cambios } : c)));

  async function sumarPrenda(id) {
    const destino = eligiendoEn;
    setEligiendoEn(null);
    if (!grupoIds.includes(id) && !(await onAlternarGrupo(id))) return;
    if (destino && destino !== '*') {
      onCambiarConjuntos(conjuntos.map((c) => (c.id === destino && !(c.grupoIds || []).includes(id) ? { ...c, grupoIds: [...(c.grupoIds || []), id] } : c)));
    }
  }
  // Sacarla de un conjunto no la borra: queda "Sin conjunto" (con sus zonas
  // y su diseño) para pasarla a otro. Desde ahí, o sin conjuntos, sí sale de
  // la producción (eso se confirma).
  async function quitarPrenda(id, conjuntoId) {
    if (conjuntoId) { cambiar(conjuntoId, { grupoIds: (conjuntos.find((c) => c.id === conjuntoId)?.grupoIds || []).filter((x) => x !== id) }); return; }
    await onAlternarGrupo(id);
  }
  function separar() {
    onCambiarConjuntos([{ id: nuevoId(), nombre: 'Conjunto 1', grupoIds: [...grupoIds] }, { id: nuevoId(), nombre: 'Conjunto 2', grupoIds: [] }]);
  }
  function quitarConjunto(c) {
    if ((c.grupoIds || []).length && !window.confirm('¿Quitar el conjunto «' + c.nombre + '»? Sus prendas siguen en la producción.')) return;
    onCambiarConjuntos(conjuntos.filter((x) => x.id !== c.id));
  }

  const tarjeta = (id, conjuntoId, mover) => {
    const g = grupoDe(id);
    if (!g) return null;
    return (
      <TarjetaPrenda key={id} grupo={g} dibujos={miniaturasDe(id)} onElegir={() => onElegirPrenda(id)}
        onSumarPieza={() => setSumandoPieza(id)} onQuitar={() => quitarPrenda(id, conjuntoId)} mover={mover}
        tituloQuitar={conjuntoId ? 'Sacar de este conjunto' : 'Sacar «' + g.nombre + '» de la producción'} />
    );
  };
  const botonSumar = (destino) => (
    <button type="button" onClick={() => setEligiendoEn(destino)} title="Sumar una prenda"
      className={'flex h-24 w-28 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-xs transition-colors ' +
        (eligiendoEn === destino ? 'border-primary text-primary' : 'border-border text-faint-foreground hover:border-primary hover:text-primary')}>
      <Icono nombre="mas" size={22} />
      Prenda
    </button>
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-stretch gap-3">
        {!conConjuntos && (
          <div className="flex min-w-[260px] flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2">
              <Icono nombre="prenda" size={18} className="text-primary" />
              <span className="text-sm font-semibold">Prendas</span>
              <span className="ml-2"><Tallas tallas={grupoIds.length ? tallasDe(grupoIds) : null} /></span>
            </div>
            <div className="flex flex-wrap gap-4">
              {grupoIds.map((id) => tarjeta(id, null))}
              {botonSumar('*')}
            </div>
          </div>
        )}

        {conjuntos.map((c) => (
          <div key={c.id} className="flex min-w-[260px] flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2">
              <Icono nombre="persona" size={18} className="text-primary" />
              <input value={c.nombre} onChange={(e) => cambiar(c.id, { nombre: e.target.value })} aria-label="Nombre del conjunto" placeholder="Nombre (ej. Niño)"
                className="w-36 rounded-md border border-transparent bg-transparent px-1 py-0.5 text-sm font-semibold text-foreground outline-none hover:border-border focus:border-primary" />
              <span className="ml-auto"><BotonIcono icono="basura" titulo={'Quitar el conjunto «' + c.nombre + '»'} onClick={() => quitarConjunto(c)} peligro /></span>
            </div>
            <Tallas tallas={(c.grupoIds || []).length ? tallasDe(c.grupoIds) : null} />
            <div className="flex flex-wrap gap-4">
              {(c.grupoIds || []).filter((id) => grupoIds.includes(id)).map((id) => tarjeta(id, c.id))}
              {botonSumar(c.id)}
            </div>
          </div>
        ))}

        {sueltas.length > 0 && (
          <div className="flex min-w-[220px] flex-col gap-3 rounded-2xl border-2 border-dashed border-danger/60 p-4">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-danger" title="Estas prendas no están en ningún conjunto: no salen en ningún pedido">
              <Icono nombre="aviso" size={16} /> Sin conjunto
            </span>
            <div className="flex flex-wrap gap-4">
              {sueltas.map((id) => tarjeta(id, null, (
                <span className="flex flex-wrap justify-center gap-1">
                  {conjuntos.map((c) => (
                    <button key={c.id} type="button" onClick={() => cambiar(c.id, { grupoIds: [...(c.grupoIds || []), id] })}
                      title={'Pasar a «' + c.nombre + '»'}
                      className="flex items-center gap-0.5 rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:border-primary hover:text-primary">
                      <Icono nombre="flecha" size={10} />{c.nombre || 'sin nombre'}
                    </button>
                  ))}
                </span>
              )))}
            </div>
          </div>
        )}

        {grupoIds.length > 0 && (
          <button type="button" onClick={conConjuntos ? () => onCambiarConjuntos([...conjuntos, { id: nuevoId(), nombre: 'Conjunto ' + (conjuntos.length + 1), grupoIds: [] }]) : separar}
            title={conConjuntos ? 'Otro conjunto' : 'Separar en conjuntos: cada jugador del pedido va con uno (ej. adulto y niño)'}
            className="flex min-w-[140px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-border px-4 text-xs text-faint-foreground transition-colors hover:border-primary hover:text-primary">
            <span className="flex items-center"><Icono nombre="persona" size={20} /><Icono nombre="mas" size={14} /></span>
            {conConjuntos ? 'Conjunto' : 'Separar en conjuntos'}
          </button>
        )}
      </div>

      {eligiendoEn && (
        <ElegirPrenda grupos={grupos} piezas={piezas} onCerrar={() => setEligiendoEn(null)} onElegir={sumarPrenda}
          excluir={eligiendoEn === '*' ? grupoIds : (conjuntos.find((c) => c.id === eligiendoEn)?.grupoIds || [])} />
      )}
      {sumandoPieza && grupoDe(sumandoPieza) && renderSumarPieza(grupoDe(sumandoPieza), () => setSumandoPieza(null))}
      {heredar}
    </section>
  );
}
