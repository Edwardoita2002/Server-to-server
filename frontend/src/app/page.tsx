import TablaDinamica from "@/components/TablaDinamica";
import { getRecords, RecordItem } from "@/services/goApiService";

// Forzar que esta página se ejecute en modo dinámico para que cargue los datos actualizados del backend en cada petición
export const dynamic = "force-dynamic";

export default async function Home() {
  let data: RecordItem[] = [];
  let error: string | null = null;

  try {
    // 1. Hacemos la llamada segura llamando directamente al servicio desde este Server Component
    data = await getRecords();
  } catch (err: any) {
    console.error("Error al obtener datos iniciales en Server Component:", err);
    error = `No se pudo conectar con el servidor backend en Go (${process.env.GO_API_URL || "http://localhost:8080"}). ¿Está encendido el servidor?`;
  }

  return (
    <main className="min-h-screen bg-black text-zinc-100 p-4 md:p-8 flex flex-col items-center">
      <div className="w-full max-w-6xl space-y-8">
        
        {/* Encabezado Principal */}
        <header className="flex flex-col md:flex-row md:items-center justify-between border-b border-zinc-800 pb-6 gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="bg-violet-950 text-violet-400 border border-violet-900/50 px-2.5 py-0.5 rounded text-xs font-semibold uppercase tracking-wider">
                Next.js (App Router)
              </span>
              <span className="bg-cyan-950 text-cyan-400 border border-cyan-900/50 px-2.5 py-0.5 rounded text-xs font-semibold uppercase tracking-wider">
                Go Backend API
              </span>
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight mt-2 text-white bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-zinc-500">
              Comunicación Server-to-Server
            </h1>
            <p className="text-zinc-400 text-base mt-2 max-w-2xl leading-relaxed">
              Esta demostración muestra cómo mantener un frontend interactivo y dinámico usando Componentes de Cliente sin comprometer la seguridad de las credenciales de tu backend.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl">
            <div className="w-2.5 h-2.5 bg-violet-500 rounded-full animate-pulse"></div>
            <span className="text-xs text-zinc-400 font-medium">Node.js Server Side Auth</span>
          </div>
        </header>

        {/* Mensaje de Advertencia si la API de Go no está disponible */}
        {error && (
          <div className="bg-amber-950/30 border border-amber-900/50 p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-amber-400 font-bold text-base flex items-center gap-2">
                ⚠️ Conexión con Go no establecida
              </h3>
              <p className="text-amber-300/80 text-sm leading-relaxed">{error}</p>
            </div>
            <div className="shrink-0 text-xs bg-amber-900/20 border border-amber-800/40 text-amber-300 px-3 py-2 rounded-xl">
              Ejecuta el backend en el puerto 8080 para ver los datos iniciales
            </div>
          </div>
        )}

        {/* Componente Dinámico de Cliente */}
        <section className="space-y-4">
          <TablaDinamica datosIniciales={data} />
        </section>

        {/* Sección Explicativa de Conceptos */}
        <section className="bg-zinc-950 border border-zinc-900 rounded-2xl p-6 md:p-8 space-y-6">
          <h2 className="text-xl font-bold text-white tracking-tight">¿Cómo funciona esta arquitectura?</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-violet-950 text-violet-400 font-bold text-xs border border-violet-900">1</span>
                <h4 className="font-bold text-zinc-200">Patrón 1: Carga Inicial (Props)</h4>
              </div>
              <p className="text-zinc-400 text-sm leading-relaxed">
                El componente principal <code className="text-violet-400 bg-violet-950/20 px-1 py-0.5 rounded font-mono text-xs">page.tsx</code> es un Server Component por defecto. Hace la petición segura a la API llamando a <code className="text-zinc-300 font-mono text-xs">getRecords()</code> de nuestro servicio. Luego le pasa los datos iniciales como props a <code className="text-violet-400 bg-violet-950/20 px-1 py-0.5 rounded font-mono text-xs">TablaDinamica</code>, el cual se encarga de la interactividad.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-violet-950 text-violet-400 font-bold text-xs border border-violet-900">2</span>
                <h4 className="font-bold text-zinc-200">Patrón 2: Búsqueda Interactiva (Server Action)</h4>
              </div>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Si necesitas recargar o filtrar en base de datos desde el navegador, no haces fetch directo a Go. En su lugar, llamas al Server Action <code className="text-violet-400 bg-violet-950/20 px-1 py-0.5 rounded font-mono text-xs">fetchRecordsFromGo</code>. Next.js hace de puente seguro: ejecuta la petición a Go del lado del servidor de Node y devuelve el resultado, ocultando por completo las URL y tokens secretos del navegador.
              </p>
            </div>
          </div>
        </section>

      </div>
    </main>
  );
}
