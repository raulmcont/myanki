-- Ejecutar una sola vez sobre el esquema anterior, con la aplicación detenida.
-- npx prisma db execute --schema prisma/schema.prisma --file prisma/integer-ids.sql
BEGIN;
SET LOCAL lock_timeout = '10s';
LOCK TABLE users, accounts, sessions, user_settings, verification_tokens, languages, decks, deck_stats, cards, card_scheduling, card_reviews, study_sessions, study_session_cards, daily_study_stats, srs_settings IN ACCESS EXCLUSIVE MODE;

-- Las FK antiguas apuntan a las columnas que pasarán a llamarse uuid.
ALTER TABLE accounts DROP CONSTRAINT "accounts_userId_fkey";
ALTER TABLE sessions DROP CONSTRAINT "sessions_userId_fkey";
ALTER TABLE user_settings DROP CONSTRAINT "user_settings_userId_fkey";
ALTER TABLE languages DROP CONSTRAINT "languages_userId_fkey";
ALTER TABLE decks DROP CONSTRAINT "decks_userId_fkey";
ALTER TABLE decks DROP CONSTRAINT "decks_languageId_fkey";
ALTER TABLE deck_stats DROP CONSTRAINT "deck_stats_deckId_fkey";
ALTER TABLE cards DROP CONSTRAINT "cards_deckId_fkey";
ALTER TABLE cards DROP CONSTRAINT "cards_userId_fkey";
ALTER TABLE card_scheduling DROP CONSTRAINT "card_scheduling_cardId_fkey";
ALTER TABLE card_scheduling DROP CONSTRAINT "card_scheduling_userId_fkey";
ALTER TABLE card_reviews DROP CONSTRAINT "card_reviews_cardId_fkey";
ALTER TABLE card_reviews DROP CONSTRAINT "card_reviews_userId_fkey";
ALTER TABLE study_sessions DROP CONSTRAINT "study_sessions_userId_fkey";
ALTER TABLE study_sessions DROP CONSTRAINT "study_sessions_deckId_fkey";
ALTER TABLE study_session_cards DROP CONSTRAINT "study_session_cards_sessionId_fkey";
ALTER TABLE study_session_cards DROP CONSTRAINT "study_session_cards_cardId_fkey";
ALTER TABLE daily_study_stats DROP CONSTRAINT "daily_study_stats_userId_fkey";
ALTER TABLE srs_settings DROP CONSTRAINT "srs_settings_userId_fkey";

-- deck_stats usaba la clave del mazo como PK y carecía de UUID propio.
ALTER TABLE deck_stats ADD COLUMN uuid TEXT NOT NULL DEFAULT gen_random_uuid()::text;
ALTER TABLE deck_stats ALTER COLUMN uuid DROP DEFAULT;
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'accounts', 'sessions', 'user_settings',
    'verification_tokens', 'languages', 'decks', 'deck_stats',
    'cards', 'card_scheduling', 'card_reviews', 'study_sessions',
    'study_session_cards', 'daily_study_stats', 'srs_settings'
  ] LOOP
    IF t <> 'deck_stats' THEN
      EXECUTE format('ALTER TABLE %I RENAME COLUMN id TO uuid', t);
    END IF;
    EXECUTE format('CREATE UNIQUE INDEX %I ON %I (uuid)', t || '_uuid_key', t);
    EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', t, t || '_pkey');
    EXECUTE format('ALTER TABLE %I ADD COLUMN id SERIAL PRIMARY KEY', t);
  END LOOP;
END $$;

-- USING conserva los índices y restricciones de unicidad de las columnas.
-- Una referencia obligatoria huérfana aborta la transacción por NOT NULL.
-- Una tarjeta pausada ya eliminada deja currentCardId en NULL.
CREATE FUNCTION pg_temp.lookup_users(text) RETURNS integer
  LANGUAGE SQL STABLE STRICT AS 'SELECT id FROM users WHERE uuid = $1';
CREATE FUNCTION pg_temp.lookup_languages(text) RETURNS integer
  LANGUAGE SQL STABLE STRICT AS 'SELECT id FROM languages WHERE uuid = $1';
CREATE FUNCTION pg_temp.lookup_decks(text) RETURNS integer
  LANGUAGE SQL STABLE STRICT AS 'SELECT id FROM decks WHERE uuid = $1';
CREATE FUNCTION pg_temp.lookup_cards(text) RETURNS integer
  LANGUAGE SQL STABLE STRICT AS 'SELECT id FROM cards WHERE uuid = $1';
CREATE FUNCTION pg_temp.lookup_study_sessions(text) RETURNS integer
  LANGUAGE SQL STABLE STRICT AS 'SELECT id FROM study_sessions WHERE uuid = $1';

ALTER TABLE accounts
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE sessions
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE user_settings
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE verification_tokens
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE languages
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE decks
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId"),
  ALTER COLUMN "languageId" TYPE integer USING pg_temp.lookup_languages("languageId");
ALTER TABLE deck_stats
  ALTER COLUMN "deckId" TYPE integer USING pg_temp.lookup_decks("deckId");
ALTER TABLE cards
  ALTER COLUMN "deckId" TYPE integer USING pg_temp.lookup_decks("deckId"),
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE card_scheduling
  ALTER COLUMN "cardId" TYPE integer USING pg_temp.lookup_cards("cardId"),
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE card_reviews
  ALTER COLUMN "cardId" TYPE integer USING pg_temp.lookup_cards("cardId"),
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE study_sessions
  ALTER COLUMN "currentCardId" TYPE integer USING pg_temp.lookup_cards("currentCardId"),
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId"),
  ALTER COLUMN "deckId" TYPE integer USING pg_temp.lookup_decks("deckId");
ALTER TABLE study_session_cards
  ALTER COLUMN "sessionId" TYPE integer USING pg_temp.lookup_study_sessions("sessionId"),
  ALTER COLUMN "cardId" TYPE integer USING pg_temp.lookup_cards("cardId");
ALTER TABLE daily_study_stats
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");
ALTER TABLE srs_settings
  ALTER COLUMN "userId" TYPE integer USING pg_temp.lookup_users("userId");

CREATE UNIQUE INDEX "deck_stats_deckId_key" ON "deck_stats"("deckId");
CREATE INDEX "study_sessions_currentCardId_idx" ON "study_sessions"("currentCardId");

ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "verification_tokens" ADD CONSTRAINT "verification_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "languages" ADD CONSTRAINT "languages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "decks" ADD CONSTRAINT "decks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "decks" ADD CONSTRAINT "decks_languageId_fkey" FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "deck_stats" ADD CONSTRAINT "deck_stats_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "decks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cards" ADD CONSTRAINT "cards_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "decks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cards" ADD CONSTRAINT "cards_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_scheduling" ADD CONSTRAINT "card_scheduling_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_scheduling" ADD CONSTRAINT "card_scheduling_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_reviews" ADD CONSTRAINT "card_reviews_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_reviews" ADD CONSTRAINT "card_reviews_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_currentCardId_fkey" FOREIGN KEY ("currentCardId") REFERENCES "cards"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "decks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "study_session_cards" ADD CONSTRAINT "study_session_cards_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "study_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "study_session_cards" ADD CONSTRAINT "study_session_cards_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "daily_study_stats" ADD CONSTRAINT "daily_study_stats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "srs_settings" ADD CONSTRAINT "srs_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
