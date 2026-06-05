package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

type Record struct {
	ID        int       `json:"id"`
	Nombre    string    `json:"nombre"`
	Precio    float64   `json:"precio"`
	Categoria string    `json:"categoria"`
	Stock     int       `json:"stock"`
	CreatedAt time.Time `json:"created_at"`
}

var baseData = []Record{
	{ID: 1, Nombre: "Coca Cola 500ml", Precio: 1.50, Categoria: "Bebidas", Stock: 50, CreatedAt: time.Now()},
	{ID: 2, Nombre: "Papas Fritas Lay's", Precio: 2.20, Categoria: "Snacks", Stock: 30, CreatedAt: time.Now()},
	{ID: 3, Nombre: "Chocolate Hershey's", Precio: 3.00, Categoria: "Dulces", Stock: 25, CreatedAt: time.Now()},
	{ID: 4, Nombre: "Agua Mineral 1L", Precio: 1.00, Categoria: "Bebidas", Stock: 100, CreatedAt: time.Now()},
	{ID: 5, Nombre: "Gaseosa Pepsi 1.5L", Precio: 2.50, Categoria: "Bebidas", Stock: 40, CreatedAt: time.Now()},
	{ID: 6, Nombre: "Galletas Oreo", Precio: 1.80, Categoria: "Dulces", Stock: 60, CreatedAt: time.Now()},
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	secretToken := os.Getenv("GO_API_SECRET_TOKEN")
	if secretToken == "" {
		secretToken = "super-secret-token-123"
		log.Println("WARNING: GO_API_SECRET_TOKEN is not set. Using default: super-secret-token-123")
	}

	// Middleware for logging & token authentication
	authMiddleware := func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			// Print request info
			log.Printf("[%s] %s %s - Host: %s, User-Agent: %s", r.Method, r.URL.Path, r.URL.RawQuery, r.RemoteAddr, r.UserAgent())

			// Handle Preflight CORS requests
			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-Server-Token, Authorization")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			if r.Method == "OPTIONS" {
				w.WriteHeader(http.StatusOK)
				return
			}

			// Validate token
			token := r.Header.Get("X-Server-Token")
			if token == "" {
				// Also support Authorization header
				authHeader := r.Header.Get("Authorization")
				if strings.HasPrefix(authHeader, "Bearer ") {
					token = strings.TrimPrefix(authHeader, "Bearer ")
				}
			}

			if token != secretToken {
				log.Printf("Unauthorized request with token: %q", token)
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusUnauthorized)
				json.NewEncoder(w).Encode(map[string]string{"error": "Unauthorized: Invalid or missing server token"})
				return
			}

			next(w, r)
		}
	}

	// Route handler
	http.HandleFunc("/api/data", authMiddleware(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		
		q := r.URL.Query().Get("q")
		if q == "" {
			json.NewEncoder(w).Encode(baseData)
			return
		}

		// Filter data by name or category
		filtered := []Record{}
		for _, item := range baseData {
			if strings.Contains(strings.ToLower(item.Nombre), strings.ToLower(q)) || 
			   strings.Contains(strings.ToLower(item.Categoria), strings.ToLower(q)) {
				filtered = append(filtered, item)
			}
		}
		json.NewEncoder(w).Encode(filtered)
	}))

	// Status endpoint (no auth needed, just to verify server is running)
	http.HandleFunc("/status", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Access-Control-Allow-Origin", "*")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"status": "online",
			"time":   time.Now().Format(time.RFC3339),
		})
	})

	log.Printf("Server listening on port %s...", port)
	err := http.ListenAndServe(":"+port, nil)
	if err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
