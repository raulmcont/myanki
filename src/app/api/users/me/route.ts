import { publicUser } from "@/server/public-user";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  preferredLang: z.enum(["es", "en"]).optional(),
  avatarUrl: z.string().url().nullable().optional(),
});

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { uuid: session.user.id },
    select: {
      uuid: true,
      email: true,
      name: true,
      avatarUrl: true,
      preferredLang: true,
      emailVerified: true,
      createdAt: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ user: publicUser(user) });
}

export async function PATCH(request: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validation = updateProfileSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const user = await prisma.user.update({
      where: { uuid: session.user.id },
      data: validation.data,
      select: {
        uuid: true,
        email: true,
        name: true,
        avatarUrl: true,
        preferredLang: true,
      },
    });

    return NextResponse.json({ user: publicUser(user) });
  } catch (error) {
    console.error("Update profile error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
