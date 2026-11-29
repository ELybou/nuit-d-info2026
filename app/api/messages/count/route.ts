import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const count = await prisma.message.count();
    return NextResponse.json({ count });
  } catch (error) {
    console.error("Unable to count messages:", error);
    return NextResponse.json(
      { error: "Impossible de récupérer le nombre de messages." },
      { status: 500 },
    );
  }
}
