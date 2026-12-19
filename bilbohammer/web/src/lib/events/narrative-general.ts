import type { Prisma } from "@prisma/client";
import { ACTIVE_EVENT_REGISTRATION_STATUSES } from "@/lib/event-registrations";

export function firstGeneralRegistration(db: Pick<Prisma.TransactionClient, "eventRegistration">, eventId: string, userId: number) {
  return db.eventRegistration.findFirst({
    where: {
      eventId, userId, status: { in: [...ACTIVE_EVENT_REGISTRATION_STATUSES] },
      event: { type: "NARRATIVE", OR: [{ narrative: null }, { narrative: { showGenerals: true } }] },
      narrativeGenerals: { none: { eventId } },
    },
    select: { id: true },
  });
}
