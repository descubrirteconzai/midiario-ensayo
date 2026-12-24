// copia.jsx — guardar y recuperar una copia de lo escrito.
// La copia es un archivo que se lleva la clienta: no pasa por ningún servidor.

const DT_COPIA_KEY = 'dt21_copia_v1';

function dtUltimaCopia() {
  try { return Number(localStorage.getItem(DT_COPIA_KEY)) || 0; } catch (e) { return 0; }
}

function dtArmarCopia() {
  return JSON.stringify({ app: 'mi-diario', version: 1, fecha: new Date().toISOString(),
    diario: dtLoad(), anteriores: dtLoadArchive() });
}

// Devuelve 'lista', 'cancelada' o 'error'.
async function dtGuardarCopia() {
  try {
    const nombre = 'mi-diario-copia-' + dtLocalKey() + '.txt';
    const archivo = new File([dtArmarCopia()], nombre, { type: 'text/plain' });
    const celu = window.matchMedia('(pointer: coarse)').matches;
    if (celu && navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo], title: 'Mi Diario · copia' }); }
      catch (e) { if (e && e.name === 'AbortError') return 'cancelada'; dtBajarArchivo(archivo); }
    } else dtBajarArchivo(archivo);
    try { localStorage.setItem(DT_COPIA_KEY, String(Date.now())); } catch (e) {}
    return 'lista';
  } catch (e) { return 'error'; }
}

function dtBajarArchivo(archivo) {
  const url = URL.createObjectURL(archivo);
  const a = document.createElement('a');
  a.href = url; a.download = archivo.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function dtEsObjeto(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

// Lee el archivo y lo revisa antes de tocar nada.
function dtLeerCopia(texto) {
  let c;
  try { c = JSON.parse(texto); } catch (e) { return null; }
  if (!dtEsObjeto(c) || c.app !== 'mi-diario' || c.version !== 1) return null;
  if (!dtEsObjeto(c.diario) || !dtEsObjeto(c.diario.entries) || !Array.isArray(c.anteriores)) return null;
  if (isNaN(new Date(c.diario.startDate))) return null;
  if (!c.anteriores.every(p => dtEsObjeto(p) && p.id && dtEsObjeto(p.entries))) return null;
  return c;
}

// Recupera la copia sin perder lo que ya hay: lo actual pasa a "Semanas anteriores".
function dtRecuperarCopia(c) {
  const actual = dtLoad();
  const antesDiario = localStorage.getItem(DT_KEY);
  const antesLista = localStorage.getItem(DT_ARCHIVE_KEY);
  try {
    const igual = JSON.stringify(actual.entries) === JSON.stringify(c.diario.entries);
    const lista = igual ? dtLoadArchive() : dtArchiveJourney(actual);
    const ids = new Set(lista.map(p => p.id));
    const junta = [...lista, ...c.anteriores.filter(p => !ids.has(p.id))]
      .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
    localStorage.setItem(DT_ARCHIVE_KEY, JSON.stringify(junta));
    localStorage.setItem(DT_KEY, JSON.stringify({ ...dtDefaultState(), ...c.diario }));
    return true;
  } catch (e) {
    try {
      if (antesLista == null) localStorage.removeItem(DT_ARCHIVE_KEY); else localStorage.setItem(DT_ARCHIVE_KEY, antesLista);
      if (antesDiario != null) localStorage.setItem(DT_KEY, antesDiario);
    } catch (err) {}
    return false;
  }
}

function DTCopiaCard() {
  const [aviso, setAviso] = React.useState('');
  const [ultima, setUltima] = React.useState(dtUltimaCopia);
  const [lista, setLista] = React.useState(null);
  const campo = React.useRef(null);
  const texto = { fontFamily: 'var(--f-sans)', fontSize: 14, color: 'var(--ink-soft)', margin: '0 4px 12px', lineHeight: 1.45 };
  const guardar = async () => {
    const r = await dtGuardarCopia();
    setUltima(dtUltimaCopia());
    setAviso(r === 'lista' ? 'Listo. Guardala en un lugar que sea solo tuyo.'
      : r === 'error' ? 'No pude armar la copia. Probá de nuevo.' : '');
  };
  const elegir = async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let c = null;
    try { c = dtLeerCopia(await f.text()); } catch (err) {}
    setLista(c);
    setAviso(c ? '' : 'Ese archivo no es una copia de Mi Diario.');
  };
  const recuperar = () => {
    if (dtRecuperarCopia(lista)) location.reload();
    else { setLista(null); setAviso('No pude recuperarla. Lo que ya tenías sigue igual.'); }
  };
  return (
    <div>
      <p style={texto}>
        Si cambiás de teléfono o borrás los datos del navegador, con esta copia recuperás lo que escribiste.
        El archivo se puede leer: guardalo donde solo entres vos.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <DTButton variant="soft" onClick={guardar}>Guardar una copia</DTButton>
        {lista ? (
          <div style={dtPfCard}>
            <p style={{ ...texto, margin: '0 0 12px' }}>
              Copia del {new Date(lista.fecha).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}.
              Lo que tenés ahora no se pierde: queda en «Semanas anteriores».
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <DTButton onClick={recuperar}>Recuperar esta copia</DTButton>
              <DTButton variant="ghost" onClick={() => setLista(null)}>Ahora no</DTButton>
            </div>
          </div>
        ) : (
          <DTButton variant="ghost" onClick={() => campo.current && campo.current.click()}>Recuperar una copia</DTButton>
        )}
      </div>
      <input ref={campo} id="dt-copia-archivo" type="file" accept=".txt,text/plain" onChange={elegir}
        aria-label="Elegir el archivo de la copia" style={{ display: 'none' }} />
      <p role="status" style={{ ...texto, margin: '12px 4px 0' }}>
        {aviso || (ultima ? 'Última copia: ' + new Date(ultima).toLocaleDateString('es', { day: 'numeric', month: 'long' }) + '.' : 'Todavía no guardaste ninguna copia.')}
      </p>
    </div>
  );
}

// Aviso suave en la pantalla de Hoy: con 3 días escritos y sin copia en la última semana.
function DTCopiaAviso({ state }) {
  const [oculto, setOculto] = React.useState(false);
  const dias = Object.values(state.entries || {}).filter(e => e && (e.morning || e.night || e.exercise)).length;
  const reciente = Date.now() - dtUltimaCopia() < 7 * 24 * 60 * 60 * 1000;
  if (oculto || state.usedDemo || dias < 3 || reciente) return null;
  return (
    <div id="dt-copia-aviso" style={{ ...dtPfCard, margin: '0 20px 24px' }}>
      <p style={{ fontFamily: 'var(--f-sans)', fontSize: 15, color: 'var(--ink-soft)', margin: '0 0 12px', lineHeight: 1.45 }}>
        Ya escribiste {dias} días. ¿Guardamos una copia, por las dudas?
      </p>
      <div style={{ display: 'flex', gap: 10 }}>
        <DTButton variant="soft" style={{ flex: 1, fontSize: 15 }}
          onClick={async () => { if (await dtGuardarCopia() === 'lista') setOculto(true); }}>Guardar copia</DTButton>
        <DTButton variant="ghost" style={{ flex: 1, fontSize: 15 }} onClick={() => setOculto(true)}>Después</DTButton>
      </div>
    </div>
  );
}

Object.assign(window, { dtGuardarCopia, dtArmarCopia, dtLeerCopia, dtRecuperarCopia, dtUltimaCopia, DTCopiaCard, DTCopiaAviso });
