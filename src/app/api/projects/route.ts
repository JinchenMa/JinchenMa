import { getProjectsWithStats } from "@/lib/github";

export const revalidate = 3600;

export async function GET(): Promise<Response> {
  const projects = await getProjectsWithStats();
  return Response.json(
    { projects },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}
