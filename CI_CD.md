# Guía de CI/CD y Presupuesto de Despliegue en AWS

Este documento detalla el flujo de Integración y Despliegue Continuo (CI/CD) para múltiples servidores EC2 y analiza el presupuesto mensual de alojamiento para mantener los costos por debajo de los **$5.00 USD/mes**.

---

## 💰 Análisis de Costo y Tráfico (Límite de $5.00 USD/mes)

Para soportar visitas en AWS sin exceder el presupuesto de $5.00 al mes, tienes dos opciones según tu tipo de arquitectura:

### Opción A: Alojamiento en EC2 (Capa Gratuita - 12 meses)
* **Costo fijo**: **~$3.60 USD/mes** (Cargo obligatorio de AWS por la IP pública IPv4).
* **Tráfico de datos**: AWS incluye **100 GB/mes gratis** de transferencia saliente.
* **Capacidad estimada**: **~66,000 visitas/mes** (asumiendo un peso promedio de 1.5 MB por carga de la landing page).
* **Límite de gasto**: Si no superas los 100 GB de tráfico, tu costo total se mantendrá en **$3.60 USD/mes**.

### Opción B: Alojamiento Serverless (AWS Lambda + CloudFront - Gratis de por vida)
Si migras a una arquitectura Serverless (por ejemplo, usando AWS Amplify o SST):
* **Costo fijo**: **$0.00 USD/mes** (no requiere dirección IP fija dedicada).
* **Tráfico de datos**: AWS CloudFront regala **1 TB (1,000 GB) al mes gratis** de por vida.
* **Límite de cómputo**: AWS Lambda regala **1,000,000 de peticiones gratis** al mes.
* **Capacidad estimada**: **~100,000 visitas/mes** con un costo mensual de **menos de $2.00 USD** (solo pagando centavos por almacenamiento estático en S3).

---

## 🛠️ Flujo de CI/CD para 2 Servidores EC2 Diferentes

Si decides desplegar en dos servidores separados (EC2-A para el frontend y EC2-B para el backend), puedes automatizar el despliegue mediante **GitHub Actions** y **Docker**.

```text
Código en Local (Push)
        │
        ▼
 ┌──────────────┐
 │ GitHub Repo  │ (Gatilla el workflow de GitHub Actions)
 └──────┬───────┘
        │
        ├──────────────────────────────────────────────────────┐
        ▼ (Fase CI: Build de Imágenes Docker)                  ▼
 ┌──────────────────────────────────────┐              ┌───────────────────────────┐
 │   Build Next.js Docker Image         │              │  Build Go Docker Image    │
 └──────────────────┬───────────────────┘              └─────────────┬─────────────┘
                    │                                                │
                    ▼ (Push)                                         ▼ (Push)
 ┌─────────────────────────────────────────────────────────────────────────────────┐
 │ Docker Hub / AWS ECR (Registro de imágenes)                                     │
 └──────────────────┬────────────────────────────────────────────────┬─────────────┘
                    │                                                │
                    ▼ (CD vía SSH)                                   ▼ (CD vía SSH)
 ┌──────────────────────────────────────┐              ┌───────────────────────────┐
 │ EC2-A (Servidor Frontend)            │              │ EC2-B (Servidor Backend)  │
 │ - docker pull frontend:latest        │              │ - docker pull backend:lat │
 │ - docker run (Puerto 3000)           │              │ - docker run (Puerto 8080)│
 └──────────────────────────────────────┘              └───────────────────────────┘
```

### 1. Archivos Docker para cada proyecto

#### Dockerfile para el Backend Go (`backend/Dockerfile`)
```dockerfile
FROM golang:1.26-alpine AS builder
WORKDIR /app
COPY go.mod ./
RUN go mod download
COPY . .
RUN go build -o server .

FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/server .
EXPOSE 8080
CMD ["./server"]
```

#### Dockerfile para el Frontend Next.js (`frontend/Dockerfile`)
```dockerfile
FROM node:22-alpine AS base

FROM base AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
```
*(Nota: Para usar el formato `standalone` en Next.js, debes agregar `output: 'standalone'` en tu archivo `next.config.ts` o `next.config.js`)*

---

### 2. Configuración del Workflow de GitHub Actions
Crea el archivo `.github/workflows/deploy.yml` en la raíz de tu repositorio:

```yaml
name: CI/CD Pipeline to Multi-EC2

on:
  push:
    branches:
      - main

jobs:
  # Despliegue del Backend (EC2-B)
  deploy-backend:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Log in to Docker Hub
        uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKER_USERNAME }}
          password: ${{ secrets.DOCKER_PASSWORD }}

      - name: Build and Push Go Backend
        uses: docker/build-push-action@v5
        with:
          context: ./backend
          push: true
          tags: ${{ secrets.DOCKER_USERNAME }}/pos-backend:latest

      - name: Deploy to EC2-B (Go API) via SSH
        uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.EC2_BACKEND_HOST }}
          username: ubuntu
          key: ${{ secrets.EC2_SSH_KEY }}
          script: |
            echo "${{ secrets.DOCKER_PASSWORD }}" | docker login -u "${{ secrets.DOCKER_USERNAME }}" --password-stdin
            docker stop pos-backend-app || true
            docker rm pos-backend-app || true
            docker pull ${{ secrets.DOCKER_USERNAME }}/pos-backend:latest
            docker run -d \
              --name pos-backend-app \
              -p 8080:8080 \
              -e GO_API_SECRET_TOKEN="${{ secrets.GO_API_SECRET_TOKEN }}" \
              ${{ secrets.DOCKER_USERNAME }}/pos-backend:latest

  # Despliegue del Frontend (EC2-A)
  deploy-frontend:
    runs-on: ubuntu-latest
    needs: deploy-backend
    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Log in to Docker Hub
        uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKER_USERNAME }}
          password: ${{ secrets.DOCKER_PASSWORD }}

      - name: Build and Push Next.js Frontend
        uses: docker/build-push-action@v5
        with:
          context: ./frontend
          push: true
          tags: ${{ secrets.DOCKER_USERNAME }}/pos-frontend:latest

      - name: Deploy to EC2-A (Next.js) via SSH
        uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.EC2_FRONTEND_HOST }}
          username: ubuntu
          key: ${{ secrets.EC2_SSH_KEY }}
          script: |
            echo "${{ secrets.DOCKER_PASSWORD }}" | docker login -u "${{ secrets.DOCKER_USERNAME }}" --password-stdin
            docker stop pos-frontend-app || true
            docker rm pos-frontend-app || true
            docker pull ${{ secrets.DOCKER_USERNAME }}/pos-frontend:latest
            docker run -d \
              --name pos-frontend-app \
              -p 3000:3000 \
              -e GO_API_URL="http://${{ secrets.EC2_BACKEND_PRIVATE_IP }}:8080" \
              -e GO_API_SECRET_TOKEN="${{ secrets.GO_API_SECRET_TOKEN }}" \
              ${{ secrets.DOCKER_USERNAME }}/pos-frontend:latest
```

---

### 3. Secretos a configurar en GitHub Settings
En tu repositorio de GitHub, ve a **Settings > Secrets and Variables > Actions** y añade:

* `DOCKER_USERNAME`: Tu usuario de Docker Hub.
* `DOCKER_PASSWORD`: Contraseña o token de Docker Hub.
* `EC2_SSH_KEY`: Clave privada `.pem` de tus servidores EC2.
* `EC2_FRONTEND_HOST`: IP pública de la EC2-A.
* `EC2_BACKEND_HOST`: IP pública de la EC2-B.
* `EC2_BACKEND_PRIVATE_IP`: **IP privada interna** de la EC2-B (rango `10.0.x.x`) para la comunicación segura en la VPC.
* `GO_API_SECRET_TOKEN`: Token de autorización del servidor.
