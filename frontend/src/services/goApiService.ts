export interface RecordItem {
  id: number;
  nombre: string;
  precio: number;
  categoria: string;
  stock: number;
  created_at: string;
}

/**
 * Core service function to fetch records from the Go backend.
 * This can be run in any server-side environment (Server Components or Server Actions).
 */
export async function getRecords(query?: string): Promise<RecordItem[]> {
  const apiUrl = process.env.GO_API_URL || "http://localhost:8080";
  const token = process.env.GO_API_SECRET_TOKEN || "";

  const url = query 
    ? `${apiUrl}/api/data?q=${encodeURIComponent(query)}`
    : `${apiUrl}/api/data`;

  console.log(`[goApiService] Fetching URL: ${url}`);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "X-Server-Token": token,
        "Accept": "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Go API error: ${res.status} ${res.statusText}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error("Error in getRecords service:", error);
    throw new Error(error.message || "Failed to communicate with Go backend");
  }
}
