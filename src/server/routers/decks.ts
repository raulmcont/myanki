import { basicSides } from "@/lib/cards/cloze";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { protectedProcedure } from "@/server/procedures";
import { slugify } from "@/lib/slug";
import {
  deckArchiveInputSchema,
  deckCreateInputSchema,
  deckExportInputSchema,
  deckIdInputSchema,
  deckImportInputSchema,
  deckListInputSchema,
  deckSlugInputSchema,
  deckUpdateInputSchema,
} from "@/lib/validation/deck";
import {
  ensureUserLanguages,
  languageRef,
  resolveDeckLanguageId,
  resolveLanguageIdByCode,
} from "@/server/languages";
import {
  EMPTY_STATS,
  filterDecks,
  sortDecks,
} from "@/lib/decks/list";
import {
  DeckTransferError,
  csvCell,
  exportDeckRows,
  parseCsvImport,
  parseJsonImport,
  serializeCsv,
  serializeJson,
  type JsonExportPayload,
  type TransferCard,
  type TransferDeck,
} from "@/lib/decks/transfer";
import type {
  DeckDeleteImpact,
  DeckDetailResult,
  DeckListResult,
  DeckStatsView,
  DeckSummary,
  ImportResult,
} from "@/types/deck";

const MAX_SLUG_ATTEMPTS = 100;

/** Idioma del mazo, aplanado a la referencia que consumen las vistas. */
const languageRefSelect = {
  uuid: true,
  code: true,
  name: true,
  flag: true,
} satisfies Prisma.LanguageSelect;

const deckSelect = {
  uuid: true,
  id: true,
  name: true,
  slug: true,
  description: true,
  language: { select: languageRefSelect },
  isArchived: true,
  createdAt: true,
  updatedAt: true,
  lastStudiedAt: true,
} satisfies Prisma.DeckSelect;

type DeckRow = Prisma.DeckGetPayload<{ select: typeof deckSelect }>;

function endOfTodayUtc(): Date {
  const now = new Date();

  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)
  );
}

async function loadDeckRows(userId: number): Promise<DeckRow[]> {
  return prisma.deck.findMany({
    where: { userId },
    select: deckSelect,
  });
}

/**
 * Estadísticas calculadas al vuelo a partir de las tarjetas no suspendidas.
 * Se mantienen en memoria porque la tabla `deck_stats` todavía no se recalcula
 * de forma periódica (las tarjetas aún no se estudian hasta el módulo de SRS).
 */
async function loadStatsByDeck(userId: number): Promise<Map<number, DeckStatsView>> {
  const cards = await prisma.card.findMany({
    where: { userId, isSuspended: false },
    select: {
      deckId: true,
      scheduling: { select: { status: true, dueDate: true } },
    },
  });

  const dueLimit = endOfTodayUtc();
  const statsByDeck = new Map<number, DeckStatsView>();

  for (const card of cards) {
    const stats = statsByDeck.get(card.deckId) ?? { ...EMPTY_STATS };
    const scheduling = card.scheduling;
    const status = scheduling?.status ?? "new";

    stats.total += 1;

    if (status === "new") {
      stats.new += 1;
    } else if (status === "learning" || status === "relearning") {
      stats.learning += 1;
    } else {
      stats.review += 1;
    }

    if (status !== "new" && scheduling && scheduling.dueDate <= dueLimit) {
      stats.dueToday += 1;
    }

    statsByDeck.set(card.deckId, stats);
  }

  return statsByDeck;
}

async function buildUniqueSlug(
  userId: number,
  name: string,
  excludeDeckId?: number
): Promise<string> {
  const base = slugify(name);
  let candidate = base;

  for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt += 1) {
    const existing = await prisma.deck.findFirst({
      where: {
        userId,
        slug: candidate,
        ...(excludeDeckId ? { id: { not: excludeDeckId } } : {}),
      },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }

    const suffix = `-${attempt + 1}`;
    candidate = `${base.slice(0, 100 - suffix.length)}${suffix}`;
  }

  return `${base.slice(0, 90)}-${crypto.randomUUID().slice(0, 6)}`;
}

async function getOwnedDeck(userId: number, deckId: string): Promise<DeckRow> {
  const deck = await prisma.deck.findFirst({
    where: { uuid: deckId, userId },
    select: deckSelect,
  });

  if (!deck) {
    throw new Error("El mazo no existe");
  }

  return deck;
}

async function computeImpact(
  userId: number,
  deckId: number
): Promise<DeckDeleteImpact> {

  const cardCount = await prisma.card.count({
    where: { userId, deckId },
  });

  return { cardCount };
}

function toSummary(
  deck: DeckRow,
  statsByDeck: Map<number, DeckStatsView>
): DeckSummary {
  const stats = statsByDeck.get(deck.id) ?? EMPTY_STATS;

  return {
    id: deck.uuid,
    name: deck.name,
    slug: deck.slug,
    description: deck.description,
    language: languageRef(deck.language),
    isArchived: deck.isArchived,
    createdAt: deck.createdAt.toISOString(),
    updatedAt: deck.updatedAt.toISOString(),
    lastStudiedAt: deck.lastStudiedAt ? deck.lastStudiedAt.toISOString() : null,
    stats,
  };
}

async function buildTransferDeck(
  userId: number,
  deckId: number,
  leastPracticed = false,
): Promise<TransferDeck> {
  const deck = await prisma.deck.findFirst({
    where: { id: deckId, userId },
    select: {
      ...deckSelect,
      cards: {
        select: {
          _count: leastPracticed ? { select: { reviews: true } } : false,
          front: true,
          back: true,
          cardType: true,
          imageUrl: true,
          audioUrl: true,
          colorTag: true,
          isSuspended: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!deck) {
    throw new Error("El mazo no existe");
  }

  let cards = deck.cards;
  if (leastPracticed) {
    const minimum = cards.reduce(function (min, card) {
      return Math.min(min, card._count.reviews);
    }, Infinity);
    cards = cards.filter(function (card) {
      return card._count.reviews === minimum;
    });
  }

  return {
    name: deck.name,
    slug: deck.slug,
    description: deck.description,
    // El archivo exportado viaja por código ISO, no por id: es lo que permite
    // importar el mismo JSON en otro usuario con otro catálogo de idiomas.
    languageCode: deck.language?.code ?? null,
    isArchived: deck.isArchived,
    cards: cards.map(function (card) {
      return {
        ...basicSides(card),
        imageUrl: card.imageUrl,
        audioUrl: card.audioUrl,
        colorTag: card.colorTag,
        isSuspended: card.isSuspended,
      };
    }),
  };
}

function cardDuplicateKey(front: string): string {
  return front.trim().toLowerCase();
}

export const decksRouter = {
  list: protectedProcedure
    .input(deckListInputSchema)
    .handler(async ({ input, context }): Promise<DeckListResult> => {
      const [rows, stats] = await Promise.all([
        loadDeckRows(context.user.id),
        loadStatsByDeck(context.user.id),
      ]);
      const decks = rows.map(function (row) { return toSummary(row, stats); });

      const filtered = sortDecks(
        filterDecks(decks, {
          search: input.search && input.search.length > 0 ? input.search : null,
          languageId: input.languageId ?? null,
          includeArchived: input.includeArchived,
        }),
        input.sort,
        input.order
      );

      return {
        decks: filtered,
        totalDecks: decks.length,
        matchingDecks: filtered.length,
      };
    }),

  detail: protectedProcedure
    .input(deckSlugInputSchema)
    .handler(async ({ input, context }): Promise<DeckDetailResult> => {
      const userId = context.user.id;
      const deck = await prisma.deck.findFirst({ where: { userId, slug: input.slug }, select: deckSelect });

      if (!deck) {
        throw new Error("El mazo no existe");
      }

      return {
        deck: toSummary(deck, await loadStatsByDeck(userId)),
        impact: await computeImpact(userId, deck.id),
      };
    }),

  create: protectedProcedure
    .input(deckCreateInputSchema)
    .handler(async ({ input, context }): Promise<{ deck: DeckSummary }> => {
      const userId = context.user.id;
      const languageId = await resolveDeckLanguageId(
        userId,
        input.languageId ?? undefined,
      );

      const slug = await buildUniqueSlug(userId, input.name);

      const deck = await prisma.deck.create({
        data: {
          userId,
          name: input.name,
          description: input.description && input.description.length > 0 ? input.description : null,
          languageId,
          slug,
        },
        select: deckSelect,
      });

      return {
        deck: toSummary(
          deck,
          new Map()
        ),
      };
    }),

  update: protectedProcedure
    .input(deckUpdateInputSchema)
    .handler(async ({ input, context }): Promise<{ deck: DeckSummary }> => {
      const userId = context.user.id;
      const current = await getOwnedDeck(userId, input.id);

      const data: Prisma.DeckUpdateInput = {};

      if (input.name !== undefined && input.name !== current.name) {
        data.name = input.name;
        data.slug = await buildUniqueSlug(
          userId,
          input.name ?? current.name,
          current.id
        );
      }

      if (input.description !== undefined) {
        data.description = input.description.length > 0 ? input.description : null;
      }

      if (input.languageId !== undefined) {
        // A diferencia de la creación, aquí no se cae a un idioma por defecto: si el
        // id no pertenece al usuario es un error y hay que decirlo.
        const languages = await ensureUserLanguages(userId);

        if (!languages.some((language) => language.id === input.languageId)) {
          throw new Error("El idioma seleccionado no existe");
        }

        data.language = input.languageId
          ? { connect: { uuid: input.languageId } }
          : { disconnect: true };
      }

      const deck =
        Object.keys(data).length === 0
          ? current
          : await prisma.deck.update({
              where: { id: current.id },
              data,
              select: deckSelect,
            });

      const statsByDeck = await loadStatsByDeck(userId);

      return {
        deck: toSummary(deck, statsByDeck),
      };
    }),

  setArchived: protectedProcedure
    .input(deckArchiveInputSchema)
    .handler(async ({ input, context }): Promise<{ deck: DeckSummary }> => {
      const userId = context.user.id;
      const current = await getOwnedDeck(userId, input.id);

      const deck = await prisma.deck.update({
        where: { id: current.id },
        data: { isArchived: input.isArchived },
        select: deckSelect,
      });

      return { deck: toSummary(deck, await loadStatsByDeck(userId)) };
    }),

  deleteImpact: protectedProcedure
    .input(deckIdInputSchema)
    .handler(async ({ input, context }): Promise<DeckDeleteImpact> => {
      const userId = context.user.id;
      const deck = await getOwnedDeck(userId, input.id);

      return computeImpact(userId, deck.id);
    }),

  remove: protectedProcedure
    .input(deckIdInputSchema)
    .handler(async ({ input, context }): Promise<DeckDeleteImpact> => {
      const userId = context.user.id;
      const deck = await getOwnedDeck(userId, input.id);
      const impact = await computeImpact(userId, deck.id);

      await prisma.deck.delete({ where: { id: deck.id } });

      return impact;
    }),

  export: protectedProcedure
    .input(deckExportInputSchema)
    .handler(
      async ({ input, context }): Promise<{ fileName: string; mimeType: string; content: string; cardCount?: number }> => {
        const deck = await getOwnedDeck(context.user.id, input.id);
        const transferDeck = await buildTransferDeck(
          context.user.id, deck.id, input.format === "clipboard" && input.leastPracticed,
        );

        if (input.format === "clipboard") {
          const frontLanguage = deck.language?.name ?? "Anverso";
          // El mazo solo guarda el idioma del anverso.
          const backLanguage = deck.language?.code === "es" ? "Inglés" : "Español";
          const lines = [`${csvCell(frontLanguage)},${csvCell(backLanguage)}`];
          for (const card of transferDeck.cards) {
            lines.push(`${csvCell(card.front)},${csvCell(card.back)}`);
          }
          return {
            fileName: `${deck.slug}.csv`,
            mimeType: "text/csv;charset=utf-8",
            cardCount: transferDeck.cards.length,
            content: lines.join("\n"),
          };
        }

        if (input.format === "csv") {
          return {
            fileName: `${deck.slug}.csv`,
            mimeType: "text/csv;charset=utf-8",
            content: serializeCsv(exportDeckRows(transferDeck)),
            cardCount: transferDeck.cards.length,
          };
        }

        const payload: JsonExportPayload = {
          version: 1,
          exportedAt: new Date().toISOString(),
          deck: transferDeck,
        };

        return {
          fileName: `${deck.slug}.json`,
          mimeType: "application/json;charset=utf-8",
          content: serializeJson(payload),
        };
      }
    ),

  import: protectedProcedure
    .input(deckImportInputSchema)
    .handler(async ({ input, context }): Promise<ImportResult> => {
      const userId = context.user.id;

      let parsedCards: TransferCard[];
      let deckName: string | null = null;
      let deckDescription: string | null = null;
      let deckLanguageCode: string | null = null;

      if (input.format === "csv") {
        parsedCards = parseTransferFile(() => parseCsvImport(input.content).cards);
        deckName = stripExtension(input.fileName);
      } else {
        const parsed = parseTransferFile(() => parseJsonImport(input.content));
        parsedCards = parsed.cards;
        deckName = parsed.name ?? stripExtension(input.fileName);
        deckDescription = parsed.description;
        deckLanguageCode = parsed.languageCode;
      }

      let targetDeck: DeckRow;
      let createdDeck = false;

      if (input.deckId) {
        targetDeck = await getOwnedDeck(userId, input.deckId);
      } else {
        const name = (deckName && deckName.length > 0 ? deckName : "Mazo importado").slice(0, 100);
        const slug = await buildUniqueSlug(userId, name);

        // El idioma viaja por código: si el usuario no lo tenía en su catálogo se crea
        // con el nombre del catálogo de referencia.
        const languageId = deckLanguageCode
          ? await resolveLanguageIdByCode(userId, deckLanguageCode)
          : await resolveDeckLanguageId(userId, undefined);

        targetDeck = await prisma.deck.create({
          data: {
            userId,
            name,
            description: deckDescription,
            languageId,
            slug,
          },
          select: deckSelect,
        });

        createdDeck = true;
      }

      const existingCards = await prisma.card.findMany({
        where: { deckId: targetDeck.id },
        select: { id: true, front: true },
      });

      const cardsByKey = new Map(existingCards.map((card) => [cardDuplicateKey(card.front), card]));
      let createdCards = 0;
      let updatedCards = 0;
      let skippedCards = 0;

      for (const card of parsedCards) {
        const key = cardDuplicateKey(card.front);
        const existing = cardsByKey.get(key);

        if (!existing) {
          const created = await prisma.card.create({
            data: {
              deckId: targetDeck.id,
              userId,
              front: card.front,
              back: card.back,
              imageUrl: card.imageUrl,
              audioUrl: card.audioUrl,
              colorTag: card.colorTag,
              isSuspended: card.isSuspended,
              scheduling: { create: { userId, status: "new" } },
            },
          });

          cardsByKey.set(key, created);
          createdCards += 1;
          continue;
        }

        if (input.duplicateStrategy === "skip") {
          skippedCards += 1;
          continue;
        }

        if (input.duplicateStrategy === "replace") {
          await prisma.card.update({
            where: { id: existing.id },
            data: {
              back: card.back,
              cardType: "basic",
              imageUrl: card.imageUrl,
              audioUrl: card.audioUrl,
              colorTag: card.colorTag,
            },
          });

          updatedCards += 1;
          continue;
        }

        const copyFront = `${card.front} (copia)`;

        const copy = await prisma.card.create({
          data: {
            deckId: targetDeck.id,
            userId,
            front: copyFront,
            back: card.back,
            imageUrl: card.imageUrl,
            audioUrl: card.audioUrl,
            colorTag: card.colorTag,
            isSuspended: card.isSuspended,
            scheduling: { create: { userId, status: "new" } },
          },
        });

        cardsByKey.set(cardDuplicateKey(copyFront), copy);
        createdCards += 1;
      }

      return {
        deckId: targetDeck.uuid,
        deckSlug: targetDeck.slug,
        createdDeck,
        createdCards,
        updatedCards,
        skippedCards,
      };
    }),
};

function stripExtension(fileName: string | undefined): string | null {
  if (!fileName) {
    return null;
  }

  const withoutExtension = fileName.replace(/\.(json|csv)$/i, "").trim();

  return withoutExtension.length > 0 ? withoutExtension : null;
}

/** Convierte los errores de transferencia en mensajes legibles para la UI. */
function parseTransferFile<T>(parse: () => T): T {
  try {
    return parse();
  } catch (error) {
    if (error instanceof DeckTransferError) {
      throw new Error([error.message, ...error.details.slice(0, 3)].join(" · "));
    }

    throw error;
  }
}

export type DecksRouter = typeof decksRouter;
