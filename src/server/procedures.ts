import { cache } from "react";
import { os } from "@orpc/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

// Varias consultas de una misma petición pueden compartir la resolución del UUID.
const resolveUser = cache(async function (uuid: string) {
  return prisma.user.findUniqueOrThrow({
    where: { uuid },
    select: { id: true, uuid: true },
  });
});

const authMiddleware = os.middleware(async ({ next }) => {
  const session = await auth();

  return next({
    context: {
      session,
    },
  });
});

export const publicProcedure = os.use(authMiddleware);

export const protectedProcedure = publicProcedure.use(async function ({ next, context }) {
  if (!context.session?.user?.id) {
    throw new Error("No has iniciado sesión");
  }

  const user = await resolveUser(context.session.user.id);

  return next({
    context: {
      user,
    },
  });
});