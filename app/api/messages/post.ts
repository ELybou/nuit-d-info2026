import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkPostRateLimit } from "@/lib/rate-limit";

const MAX_REQUEST_BYTES = 8 * 1024;
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function getClientAddress(request: NextRequest) {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function handlePost(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: "La requête est trop volumineuse." },
      { status: 413 },
    );
  }

  const rateLimit = checkPostRateLimit(getClientAddress(request));
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Trop de messages publiés. Réessaie dans un instant." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let payload: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) {
      return NextResponse.json(
        { error: "Le corps de la requête est manquant." },
        { status: 400 },
      );
    }

    const chunks: Uint8Array[] = [];
    let byteLength = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > MAX_REQUEST_BYTES) {
        await reader.cancel();
        return NextResponse.json(
          { error: "La requête est trop volumineuse." },
          { status: 413 },
        );
      }
      chunks.push(value);
    }

    const bodyBytes = new Uint8Array(byteLength);
    let offset = 0;
    for (const chunk of chunks) {
      bodyBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const body = new TextDecoder().decode(bodyBytes);
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json(
      { error: "Le corps de la requête doit être un JSON valide." },
      { status: 400 },
    );
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json(
      { error: "Les données envoyées sont invalides." },
      { status: 400 },
    );
  }

  const data = payload as Record<string, unknown>;
  if (typeof data.firstname !== "string" || typeof data.content !== "string") {
    return NextResponse.json(
      { error: "Le prénom et le message sont obligatoires." },
      { status: 400 },
    );
  }

  const firstname = data.firstname.replace(CONTROL_CHARACTERS, "").trim();
  const content = data.content.replace(CONTROL_CHARACTERS, "").trim();

  if (!firstname || firstname.length > 100) {
    return NextResponse.json(
      { error: "Le prénom doit contenir entre 1 et 100 caractères." },
      { status: 400 },
    );
  }

  if (!content || content.length > 280) {
    return NextResponse.json(
      { error: "Le message doit contenir entre 1 et 280 caractères." },
      { status: 400 },
    );
  }

  try {
    const message = await prisma.message.create({
      data: { firstname, content },
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("Unable to publish message:", error);
    return NextResponse.json(
      { error: "Impossible de publier le message pour le moment." },
      { status: 500 },
    );
  }
}
