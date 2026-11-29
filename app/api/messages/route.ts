import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handlePost } from "./post";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

export async function POST(request: NextRequest) {
  return handlePost(request);
}

export async function GET(request: NextRequest) {
  const pageParam = Number(request.nextUrl.searchParams.get("page") ?? "1");
  const limitParam = Number(
    request.nextUrl.searchParams.get("limit") ?? String(DEFAULT_PAGE_SIZE),
  );
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const limit =
    Number.isSafeInteger(limitParam) && limitParam > 0
      ? Math.min(limitParam, MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;

  try {
    const [messages, total] = await prisma.$transaction([
      prisma.message.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.message.count(),
    ]);

    return NextResponse.json({
      messages,
      page,
      limit,
      total,
    });
  } catch (error) {
    console.error("Unable to retrieve messages:", error);
    return NextResponse.json(
      { error: "Impossible de récupérer les messages pour le moment." },
      { status: 500 },
    );
  }
}
