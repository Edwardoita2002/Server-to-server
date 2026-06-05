"use server"

import { getRecords, RecordItem } from "@/services/goApiService";

/**
 * Server Action used by Client Components.
 * Simply calls the server-side goApiService to retrieve records safely.
 */
export async function fetchRecordsFromGo(query?: string): Promise<RecordItem[]> {
  console.log(`[Server Action] fetchRecordsFromGo invoked with query: "${query || ""}"`);
  return getRecords(query);
}
