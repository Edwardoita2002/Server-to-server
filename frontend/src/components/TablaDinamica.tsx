"use client"

import { useState, useEffect } from 'react';
import { fetchRecordsFromGo } from '@/app/actions/goApi';
import { RecordItem } from '@/services/goApiService';

interface TablaDinamicaProps {
  datosIniciales: RecordItem[];
}

export default function TablaDinamica({ datosIniciales }: TablaDinamicaProps) {
  const [datos, setDatos] = useState<RecordItem[]>(datosIniciales);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(false);
  const [origenDatos, setOrigenDatos] = useState<'inicial' | 'action'>('inicial');
  const [apiStatus, setApiStatus] = useState<'online' | 'offline' | 'checking'>('checking');
  const [productoSeleccionado, setProductoSeleccionado] = useState<RecordItem | null>(null);

  // 1. Verificar estado de la API en Go directamente desde el navegador (Endpoint público con CORS)
  useEffect(() => {
    const checkApiStatus = async () => {
      try {
        const res = await fetch('http://localhost:8080/status');
        if (res.ok) {
          setApiStatus('online');
        } else {
          setApiStatus('offline');
        }
      } catch (err) {
        setApiStatus('offline');
      }
    };
    checkApiStatus();
    // Validamos el estado cada 10 segundos
    const interval = setInterval(checkApiStatus, 10000);
    return () => clearInterval(interval);
  }, []);

  // 2. Patrón de Búsqueda Local (Filtrado rápido con React state)
  const datosFiltradosLocalmente = datos.filter(d => 
    d.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    d.categoria.toLowerCase().includes(busqueda.toLowerCase())
  );

  // 3. Patrón 2: Invocar Server Action para buscar/recargar datos desde Next.js Server (hacia Go)
  const manejarBusquedaServidor = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    try {
      // El navegador llama al Server Action de Next.js. El navegador NUNCA habla con Go para obtener la data, habla con Next.js.
      const nuevosDatos = await fetchRecordsFromGo(busqueda);
      setDatos(nuevosDatos);
      setOrigenDatos('action');
    } catch (error) {
      console.error("Error al buscar en el servidor:", error);
      alert("Error al conectar con la API de Go mediante Server Action");
    } finally {
      setCargando(false);
    }
  };

  const restablecerDatos = async () => {
    setBusqueda('');
    setCargando(true);
    try {
      const nuevosDatos = await fetchRecordsFromGo('');
      setDatos(nuevosDatos);
      setOrigenDatos('inicial');
    } catch (error) {
      console.error("Error al restablecer datos:", error);
    } finally {
      setCargando(false);
    }
  };

  // Simulación de venta para mostrar reactividad con hooks en cliente
  const venderUnidad = (id: number) => {
    setDatos(prev => prev.map(item => {
      if (item.id === id && item.stock > 0) {
        const updated = { ...item, stock: item.stock - 1 };
        if (productoSeleccionado && productoSeleccionado.id === id) {
          setProductoSeleccionado(updated);
        }
        return updated;
      }
      return item;
    }));
  };

  // Métricas reactivas calculadas al vuelo en el cliente
  const totalProductos = datos.length;
  const stockTotal = datos.reduce((acc, curr) => acc + curr.stock, 0);
  const precioPromedio = totalProductos > 0 
    ? (datos.reduce((acc, curr) => acc + curr.precio, 0) / totalProductos).toFixed(2)
    : '0.00';

  return (
    <div className="w-full space-y-6">
      {/* Indicadores y Cabecera */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between bg-zinc-900 border border-zinc-800 p-6 rounded-2xl shadow-xl gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Panel de Control de Inventario</h2>
          <p className="text-zinc-400 text-sm mt-1">Demostración interactiva de comunicación segura Server-to-Server</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-zinc-500 font-medium">Estado de API Go (directo):</span>
          {apiStatus === 'checking' && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-zinc-800 text-zinc-400 animate-pulse border border-zinc-700">
              Verificando...
            </span>
          )}
          {apiStatus === 'online' && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-950 text-emerald-400 border border-emerald-800">
              <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-emerald-400 animate-ping"></span>
              API Go Online (Port 8080)
            </span>
          )}
          {apiStatus === 'offline' && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-rose-950 text-rose-400 border border-rose-800">
              <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-rose-400"></span>
              API Go Offline
            </span>
          )}
        </div>
      </div>

      {/* Tarjetas Estadísticas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl shadow-lg hover:border-violet-800/40 transition-all duration-300">
          <span className="text-zinc-500 text-sm font-semibold uppercase tracking-wider">Productos Registrados</span>
          <div className="text-3xl font-extrabold text-white mt-2 flex items-baseline gap-2">
            {totalProductos}
            <span className="text-xs font-normal text-zinc-500">ítems activos</span>
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl shadow-lg hover:border-indigo-800/40 transition-all duration-300">
          <span className="text-zinc-500 text-sm font-semibold uppercase tracking-wider">Stock Total</span>
          <div className="text-3xl font-extrabold text-white mt-2 flex items-baseline gap-2">
            {stockTotal}
            <span className="text-xs font-normal text-zinc-500">unidades en almacén</span>
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl shadow-lg hover:border-emerald-800/40 transition-all duration-300">
          <span className="text-zinc-500 text-sm font-semibold uppercase tracking-wider">Precio Promedio</span>
          <div className="text-3xl font-extrabold text-white mt-2 flex items-baseline gap-2">
            ${precioPromedio}
            <span className="text-xs font-normal text-zinc-500">USD por unidad</span>
          </div>
        </div>
      </div>

      {/* Buscador & Controles */}
      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl shadow-lg">
        <form onSubmit={manejarBusquedaServidor} className="flex flex-col md:flex-row gap-4 items-stretch md:items-center">
          <div className="flex-1 relative">
            <input 
              type="text" 
              placeholder="Buscar por nombre o categoría..." 
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-transparent transition-all"
            />
            {busqueda && (
              <span className="absolute right-3 top-3.5 text-xs text-zinc-500">
                Filtrado local: {datosFiltradosLocalmente.length} coincidencias
              </span>
            )}
          </div>
          
          <div className="flex gap-2">
            <button 
              type="submit"
              disabled={cargando}
              className="bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:bg-violet-850 text-white font-medium px-5 py-3 rounded-xl transition-all shadow-md shadow-violet-900/30 flex items-center justify-center gap-2 cursor-pointer"
            >
              {cargando ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Buscando...
                </>
              ) : 'Buscar en Servidor (Action)'}
            </button>
            
            <button 
              type="button"
              onClick={restablecerDatos}
              disabled={cargando}
              className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium px-5 py-3 rounded-xl transition-all border border-zinc-700 cursor-pointer"
            >
              Limpiar
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-zinc-500 border-t border-zinc-800/60 pt-4 gap-2">
          <div>
            Origen de datos actual: {' '}
            <span className={`font-semibold px-2 py-0.5 rounded ${
              origenDatos === 'inicial' 
                ? 'bg-blue-950/40 text-blue-400 border border-blue-900/50' 
                : 'bg-violet-950/40 text-violet-400 border border-violet-900/50'
            }`}>
              {origenDatos === 'inicial' ? 'Renderizado de Servidor (Props)' : 'Server Action (POST)'}
            </span>
          </div>
          <div>
            Las peticiones seguras incluyen un token cifrado del lado del servidor.
          </div>
        </div>
      </div>

      {/* Tabla e Información */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Tabla */}
        <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-950/40 border-b border-zinc-800 text-zinc-400 text-xs font-semibold uppercase tracking-wider">
                  <th className="py-4 px-5">ID</th>
                  <th className="py-4 px-5">Producto</th>
                  <th className="py-4 px-5 text-center">Categoría</th>
                  <th className="py-4 px-5 text-right">Precio</th>
                  <th className="py-4 px-5 text-center">Stock</th>
                  <th className="py-4 px-5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {datosFiltradosLocalmente.length > 0 ? (
                  datosFiltradosLocalmente.map((item) => (
                    <tr 
                      key={item.id}
                      onClick={() => setProductoSeleccionado(item)}
                      className={`hover:bg-zinc-800/40 transition-colors duration-150 cursor-pointer ${
                        productoSeleccionado?.id === item.id ? 'bg-violet-950/20 border-l-2 border-l-violet-600' : ''
                      }`}
                    >
                      <td className="py-4 px-5 text-zinc-500 font-mono text-xs">#{item.id}</td>
                      <td className="py-4 px-5">
                        <span className="font-semibold text-white text-sm">{item.nombre}</span>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-800 text-zinc-300 font-semibold border border-zinc-700">
                          {item.categoria}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right font-mono text-sm font-semibold text-zinc-200">
                        ${item.precio.toFixed(2)}
                      </td>
                      <td className="py-4 px-5 text-center">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          item.stock > 40 
                            ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-900/30' 
                            : item.stock >= 20 
                            ? 'bg-amber-950/50 text-amber-400 border border-amber-900/30' 
                            : 'bg-rose-950/50 text-rose-400 border border-rose-900/30 animate-pulse'
                        }`}>
                          {item.stock} uds
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => venderUnidad(item.id)}
                          disabled={item.stock === 0}
                          className="bg-zinc-850 hover:bg-violet-600 hover:text-white disabled:bg-zinc-950 disabled:text-zinc-700 text-zinc-300 text-xs font-bold py-1.5 px-3 rounded-lg transition-all border border-zinc-750 hover:border-transparent cursor-pointer"
                        >
                          Vender 1
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 text-sm">
                      No se encontraron productos con el filtro aplicado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Panel lateral de detalle (Interactividad y Hooks) */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-lg space-y-6">
          <h3 className="text-lg font-bold text-white tracking-tight border-b border-zinc-800 pb-3">
            Detalle del Registro
          </h3>
          
          {productoSeleccionado ? (
            <div className="space-y-4 text-sm">
              <div className="space-y-1">
                <span className="text-xs text-zinc-500 uppercase tracking-wider block font-semibold">Nombre del Producto</span>
                <span className="text-base font-bold text-white block">{productoSeleccionado.nombre}</span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-zinc-500 uppercase tracking-wider block font-semibold">Categoría</span>
                  <span className="font-semibold text-zinc-300 block">{productoSeleccionado.categoria}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-zinc-500 uppercase tracking-wider block font-semibold">Precio</span>
                  <span className="font-semibold text-violet-400 block">${productoSeleccionado.precio.toFixed(2)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-zinc-500 uppercase tracking-wider block font-semibold">Stock Disponible</span>
                  <span className={`font-semibold block ${productoSeleccionado.stock < 20 ? 'text-rose-400' : 'text-zinc-300'}`}>
                    {productoSeleccionado.stock} unidades
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-zinc-500 uppercase tracking-wider block font-semibold">Identificador</span>
                  <span className="font-mono text-zinc-400 block">ID: #{productoSeleccionado.id}</span>
                </div>
              </div>

              <div className="space-y-2 border-t border-zinc-800 pt-4">
                <span className="text-xs text-zinc-500 uppercase tracking-wider block font-semibold">Reactividad en Cliente</span>
                <p className="text-zinc-400 text-xs leading-relaxed">
                  Modificar el stock presionando &quot;Vender 1&quot; actualiza la interfaz local al instante de manera reactiva usando hooks (`useState`), sin realizar llamadas de escritura adicionales a la API, permitiendo una experiencia de usuario extremadamente fluida.
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-zinc-500 text-sm">
              Selecciona un producto de la tabla para visualizar sus detalles y realizar operaciones.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
