import { NextResponse } from "next/server";

import { searchQuickCompare } from "@/lib/quickcompare";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";

  if (!query) {
    return NextResponse.json({ error: "Missing required query parameter: q" }, { status: 400 });
  }

  try {
    const result = await searchQuickCompare(query);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed.";

    return NextResponse.json(
      {
        error: message,
      },
      { status: 500 },
    );
  }
}