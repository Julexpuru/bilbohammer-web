-- El texto anterior y las coordenadas del mapa libre se conservan.
ALTER TABLE "NarrativeCampaign" ADD COLUMN "introductionBlocks" JSONB;
ALTER TABLE "NarrativeGeneral" ADD COLUMN "ptgNode" TEXT;
