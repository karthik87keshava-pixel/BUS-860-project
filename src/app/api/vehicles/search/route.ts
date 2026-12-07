import { NextResponse } from "next/server";
import { searchVehicles } from "@/lib/vehicles-server";

export function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const q = params.get("q") ?? "";
  const max = Number(params.get("max"));
  return NextResponse.json({ results: searchVehicles(q.slice(0, 100), 30, Number.isFinite(max) && max > 0 ? max : undefined) });
}
