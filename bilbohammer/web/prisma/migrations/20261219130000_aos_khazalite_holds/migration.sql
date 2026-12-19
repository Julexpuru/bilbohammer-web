BEGIN;

-- El cambio de etiqueta conserva los valores del enum en los arrays de User.
ALTER TYPE "FaccionesAoS" RENAME VALUE 'FYRESLAYERS' TO 'KHAZALITE_HOLDS';

-- Solo campos de facción completos. No reescribir texto narrativo, notas ni auditorías.
DO $$
DECLARE
  alias_pattern CONSTANT text := '^[[:space:]]*(fyre[[:space:]_-]*slayers|khazali(te|d)[[:space:]_-]*holds)[[:space:]]*$';
  new_label CONSTANT text := 'Khazalite Holds';
BEGIN
  UPDATE "EventRegistration" SET "factionLabel" = new_label
  WHERE "factionLabel" ~* alias_pattern;

  UPDATE "NarrativeGeneral" SET "faction" = new_label
  WHERE "faction" ~* alias_pattern;

  UPDATE "CompetitiveMatchPlayer" SET "factionLabel" = new_label
  WHERE "factionLabel" ~* alias_pattern;

  UPDATE "CompetitiveMatchReportPlayer" SET "factionLabel" = new_label
  WHERE "factionLabel" ~* alias_pattern;

  UPDATE "PtgRoster"
  SET "data" = jsonb_set("data", '{faction}', to_jsonb(new_label)),
      "revision" = "revision" + 1, "updatedAt" = CURRENT_TIMESTAMP
  WHERE "data"->>'faction' ~* alias_pattern AND "data"->>'faction' <> new_label;

  UPDATE "TelegramBotSession"
  SET "payload" = jsonb_set("payload", '{playerFaction}', to_jsonb(new_label))
  WHERE "payload"->>'playerFaction' ~* alias_pattern;

  UPDATE "TelegramBotSession"
  SET "payload" = jsonb_set("payload", '{rivalFaction}', to_jsonb(new_label))
  WHERE "payload"->>'rivalFaction' ~* alias_pattern;
END $$;

COMMIT;
