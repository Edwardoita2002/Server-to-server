# Proyecto Server-to-Server (Next.js + Go)

Este proyecto demuestra una arquitectura moderna y segura de comunicación **Server-to-Server** utilizando **Next.js (App Router)** y una **API REST en Go**.

---

## 🔒 ¿Por qué las peticiones a la API de Go no aparecen en la pestaña "Network" (Red) del navegador?

Esta es la clave de seguridad del proyecto. En las aplicaciones frontend tradicionales (SPA) como React puro o Vite, el navegador realiza llamadas HTTP directas a tu backend, lo que expone las URLs de tu API y cualquier token o clave de acceso en la consola del navegador.

En esta arquitectura, el navegador **nunca** habla directamente con los endpoints seguros de Go:

### 1. Durante la Carga Inicial (Props desde Server Component)
* **Qué pasa**: Al ingresar a la página, el componente de servidor (`src/app/page.tsx`) realiza el `fetch` al backend de Go en la red local/privada usando la clave secreta `GO_API_SECRET_TOKEN` a través del servicio centralizado `goApiService.ts`.
* **En Network**: Solo verás la petición del documento HTML inicial. El servidor de Node.js resolvió la llamada a Go en segundo plano antes de enviarle la interfaz al navegador.

### 2. Durante la Búsqueda o Filtros (Server Actions)
* **Qué pasa**: Cuando buscas un producto, invocas la función `"use server"` `fetchRecordsFromGo` de `src/app/actions/goApi.ts`.
* **En Network**: Verás una llamada de red de tipo `POST` dirigida al propio servidor de Next.js (con cabeceras especiales como `Next-Action` y carga codificada). Next.js actúa como proxy: recibe la petición en Node, ejecuta la llamada HTTP segura a Go (puerto `8080`) adjuntando el token privado, y devuelve los datos limpios al navegador.
* **Resultado**: La URL real de tu backend en Go y el token de seguridad nunca se exponen al cliente.

### 3. Excepción: El estado de la API (`/status`)
* **Qué pasa**: Para mostrar el badge verde/rojo que indica si Go está encendido, el componente de cliente (`TablaDinamica.tsx`) realiza un `fetch` directo en un `useEffect`.
* **En Network**: Esta petición **sí** aparece en la consola de red porque se ejecuta directamente en el navegador de cara a un endpoint público que no requiere tokens de seguridad y permite CORS.

---

## ⚙️ Estructura del Proyecto

* `/backend`: API REST escrita en Go que expone `/api/data` (protegida con token) y `/status` (pública).
* `/frontend`: Aplicación Next.js configurada para consumir la API de Go de manera segura.
  * `src/services/goApiService.ts`: Lógica centralizada para peticiones HTTP a la API de Go.
  * `src/app/actions/goApi.ts`: Server Actions expuestas al frontend del cliente.
  * `src/app/page.tsx`: Server Component que ejecuta la llamada inicial de datos.
  * `src/components/TablaDinamica.tsx`: Interface interactiva de usuario (Client Component).

---

## 🚀 Cómo ejecutar el proyecto localmente

Ambos servidores ya han sido configurados para ejecutarse en segundo plano en tu entorno actual. Si necesitas detenerlos o reiniciarlos manualmente, sigue estos pasos:

### 1. Iniciar el Backend en Go
Entra a la carpeta del backend y ejecuta el servidor compilado:
```bash
cd backend
.\server.exe
```
*El backend escuchará en `http://localhost:8080`.*

### 2. Iniciar el Frontend en Next.js
Entra a la carpeta del frontend e inicia el modo desarrollo:
```bash
cd frontend
npm run dev
```
*El frontend estará disponible en `http://localhost:3000`.*

---

## ☁️ Guía de Despliegue Seguro en AWS (Producción)

Para mantener esta seguridad en la nube (AWS), debes desplegar las aplicaciones utilizando una **VPC (Virtual Private Cloud)** y subredes aisladas:

```text
▲ Internet Pública (Usuarios)
       │
       ▼ (Puerto 443 / HTTPS)
 ┌───────────────┐
 │  CloudFront   │ (Distribución CDN global)
 └───────┬───────┘
         │
         ▼ (Puerto 80/443)
 ┌────────────────────────────────────────────────────────────────────────┐
 │ AWS VPC (Virtual Private Cloud)                                        │
 │                                                                        │
 │   ┌──────────────────────────┐      ┌──────────────────────────────┐   │
 │   │ Subred Pública           │      │ Subred Privada               │   │
 │   │ (Expuesta a Internet)    │      │ (Aislada de Internet)        │   │
 │   │                          │      │                              │   │
 │   │  ┌────────────────────┐  │      │    ┌─────────────────────┐   │   │
 │   │  │ Next.js Frontend   │  │      │    │    Go Backend API   │   │   │
 │   │  │ (Puerto 3000)      ├──┼──────┼───►│    (Puerto 8080)    │   │   │
 │   │  └────────────────────┘  │      │    └─────────────────────┘   │   │
 │   │  [Security Group A]      │      │    [Security Group B]        │   │
 │   └──────────────────────────┘      └──────────────────────────────┘   │
 └────────────────────────────────────────────────────────────────────────┘
```

### Paso 1: Configurar la VPC y Subredes
1. Crea una **VPC** en AWS (por ejemplo, con el rango `10.0.0.0/16`).
2. Configura una **Subred Pública** (con salida directa a internet a través de un Internet Gateway).
3. Configura una **Subred Privada** (sin IP públicas ni acceso directo desde el exterior).

### Paso 2: Configurar los Firewalls (Security Groups)
1. **Security Group A (Next.js)**:
   * **Entrada (Inbound)**: Permite tráfico en el puerto `3000` (o el puerto que definas en tu contenedor) desde internet o desde tu Load Balancer.
2. **Security Group B (Go API)**:
   * **Entrada (Inbound)**: Permite tráfico en el puerto `8080` **ÚNICAMENTE** si el origen proviene del **Security Group A (Next.js)**. 
   * *Cualquier IP externa que intente acceder al puerto 8080 será rechazada inmediatamente.*

### Paso 3: Desplegar las Aplicaciones (usando AWS ECS Fargate o EC2)
1. **Go API**: Dockeriza tu backend y despliégalo en la **Subred Privada** usando AWS ECS Fargate. Al no tener IP pública asignada, está totalmente aislada de ataques directos desde internet.
2. **Next.js**: Dockeriza tu frontend y despliégalo en la **Subred Pública** (o conectado a la VPC a través de Lambda/Amplify). 
3. **Variables de entorno**: Define las variables de entorno de producción en el contenedor de Next.js:
   * `GO_API_URL` = La IP privada interna o DNS interno de tu contenedor de Go (ej: `http://10.0.2.55:8080`).
   * `GO_API_SECRET_TOKEN` = Tu token secreto de producción.
4. Coloca **AWS CloudFront** en frente del Application Load Balancer de tu frontend para acelerar la entrega de contenido y añadir protección HTTPS.
