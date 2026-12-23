'use server';

import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { userCanEditEvent, linkableAlbums } from "@/lib/roles";
import { slugify } from "@/lib/slugify";

export async function GET(request: Request) {
  const session = await auth();
  const url = new URL(request.url);
  const eventId = url.searchParams.get("eventId")?.trim() ?? "";
  if (!await userCanEditEvent(session, eventId)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }

  const scope = linkableAlbums(session, eventId);
  const id = url.searchParams.get("id")?.trim();
  if (id) {
    const album = await prisma.galleryAlbum.findFirst({
      where: { AND: [{ id }, scope] },
      select: { id: true, slug: true, title: true },
    });
    return NextResponse.json({ results: album ? [album] : [] });
  }

  const query = url.searchParams.get("q")?.trim();
  if (!query) {
    return NextResponse.json({ results: [] });
  }

  const slugCandidate = slugify(query, "album");

  const results = await prisma.galleryAlbum.findMany({
    where: {
      AND: [scope],
      OR: [
        { slug: { equals: slugCandidate } },
        { slug: { startsWith: slugCandidate } },
        { title: { contains: query, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      slug: true,
      title: true,
    },
    take: 10,
    orderBy: [{ title: "asc" }],
  });

  return NextResponse.json({ results });
}
