import { NextResponse } from "next/server";
import { searchVehicles } from "@/lib/vehicles-server";

export function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const q = params.get("q") ?? "";
  const max = Number(params.get("max"));
  const limit = Math.min(120, Math.max(1, Number(params.get("limit")) || 30)); // "Show more" asks for the next 30
  return NextResponse.json(searchVehicles(q.slice(0, 100), limit, Number.isFinite(max) && max > 0 ? max : undefined));
}
