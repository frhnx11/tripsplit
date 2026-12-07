"use server";

import { and, count, eq, isNull, sql } from "drizzle-orm";
import { generateKeyBetween } from "fractional-indexing";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { members, stops, trips } from "@/db/schema";
import { newJoinCode, normaliseJoinCode } from "@/lib/ids";
import { dateInZone } from "@/lib/money";
import { tripCreateSchema, tripUpdateSchema, type TripCreateInput } from "@/lib/validation";
import { ActionError, assertMember, getSessionUser } from "@/server/session";
import { afterChange, conflict, run } from "./util";

async function uniqueJoinCode() {
  for (let i = 0; i < 8; i++) {
    const code = newJoinCode();
    const [hit] = await db.select({ id: trips.id }).from(trips).where(eq(trips.joinCode, code)).limit(1);
    if (!hit) return code;
  }
  throw new ActionError("Could not create a join code, please retry");
}

export async function createTrip(input: TripCreateInput) {
  return run(async () => {
    const user = await getSessionUser();
    if (!user) throw new ActionError("Please sign in first", "unauthorized");
    const v = tripCreateSchema.parse(input);
    const joinCode = await uniqueJoinCode();

    const tripId = await db.transaction(async (tx) => {
      const [trip] = await tx
        .insert(trips)
        .values({
          name: v.name,
          startDate: v.startDate,
          endDate: v.endDate,
          currency: v.currency,
          joinCode,
          createdById: user.id,
        })
        .returning();
      await tx.insert(members).values({
        tripId: trip.id,
        userId: user.id,
        displayName: v.yourName?.trim() || user.name,
        role: "admin",
        activeFrom: v.startDate,
        color: 0,
      });
      const first = generateKeyBetween(null, null);
      await tx.insert(stops).values([
        { tripId: trip.id, name: v.origin, position: first, updatedById: user.id },
        {
          tripId: trip.id,
          name: v.destination,
          position: generateKeyBetween(first, null),
          updatedById: user.id,
        },
      ]);
      return trip.id;
    });

    await afterChange(tripId, user, "trip.create", `${user.name} created the trip`);
    revalidatePath("/trips");
    return { tripId };
  });
}

/** Look up a trip by join code (for the join page preview). */
export async function previewJoinCode(code: string) {
  return run(async () => {
    const normalised = normaliseJoinCode(code);
    if (normalised.length < 4) throw new ActionError("That code looks too short");
    const [trip] = await db
      .select({ id: trips.id, name: trips.name })
      .from(trips)
      .where(eq(trips.joinCode, normalised))
      .limit(1);
    if (!trip) throw new ActionError("No trip found with that code", "not_found");
    return { code: normalised, tripId: trip.id, name: trip.name };
  });
}

const joinSchema = z.object({
  code: z.string(),
  claimMemberId: z.string().nullable().optional(),
  displayName: z.string().trim().max(40).optional(),
});

export async function joinTrip(input: z.input<typeof joinSchema>) {
  return run(async () => {
    const user = await getSessionUser();
    if (!user) throw new ActionError("Please sign in first", "unauthorized");
    const v = joinSchema.parse(input);
    const code = normaliseJoinCode(v.code);
    const [trip] = await db.select().from(trips).where(eq(trips.joinCode, code)).limit(1);
    if (!trip) throw new ActionError("This invite link is no longer valid", "not_found");

    const [existing] = await db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.tripId, trip.id), eq(members.userId, user.id)))
      .limit(1);
    if (existing) return { tripId: trip.id };

    let joinedAs: string;
    if (v.claimMemberId) {
      // Claim a spot the admin reserved ("Neha"). Atomic: only if still unclaimed.
      const claimed = await db
        .update(members)
        .set({ userId: user.id, version: sql`${members.version} + 1` })
        .where(
          and(
            eq(members.id, v.claimMemberId),
            eq(members.tripId, trip.id),
            isNull(members.userId),
          ),
        )
        .returning();
      if (!claimed[0]) throw new ActionError("Someone already claimed that spot", "conflict");
      joinedAs = claimed[0].displayName;
    } else {
      const today = dateInZone(new Date(), trip.timezone);
      const [{ n }] = await db.select({ n: count() }).from(members).where(eq(members.tripId, trip.id));
      const name = v.displayName?.trim() || user.name;
      await db.insert(members).values({
        tripId: trip.id,
        userId: user.id,
        displayName: name,
        role: "member",
        // Joining before the trip starts → share from Day 1. Mid-trip → from today.
        activeFrom: today < trip.startDate ? trip.startDate : today,
        joinedAt: new Date(),
        color: Number(n) % 8,
      });
      joinedAs = name;
    }

    await afterChange(trip.id, user, "member.join", `${joinedAs} joined the trip`);
    revalidatePath("/trips");
    return { tripId: trip.id };
  });
}

export async function updateTrip(input: z.input<typeof tripUpdateSchema>) {
  return run(async () => {
    const v = tripUpdateSchema.parse(input);
    const { user } = await assertMember(v.tripId, { admin: true });
    const updated = await db
      .update(trips)
      .set({
        name: v.name,
        startDate: v.startDate,
        endDate: v.endDate,
        currency: v.currency,
        budgetMinor: v.budgetMinor ?? null,
        version: sql`${trips.version} + 1`,
      })
      .where(and(eq(trips.id, v.tripId), eq(trips.version, v.version)))
      .returning({ id: trips.id });
    if (!updated[0]) conflict("trip");
    await afterChange(v.tripId, user, "trip.update", `${user.name} updated the trip details`);
    return null;
  });
}

export async function setTripStatus(tripId: string, status: "active" | "closed") {
  return run(async () => {
    const { user, trip } = await assertMember(tripId, { admin: true, allowClosed: true });
    if (trip.status === status) return null;
    await db
      .update(trips)
      .set({
        status,
        closedAt: status === "closed" ? new Date() : null,
        version: sql`${trips.version} + 1`,
      })
      .where(eq(trips.id, tripId));
    await afterChange(
      tripId,
      user,
      status === "closed" ? "trip.close" : "trip.reopen",
      status === "closed" ? `${user.name} closed the trip` : `${user.name} reopened the trip`,
    );
    return null;
  });
}

export async function regenerateJoinCode(tripId: string) {
  return run(async () => {
    const { user } = await assertMember(tripId, { admin: true, allowClosed: true });
    const joinCode = await uniqueJoinCode();
    await db.update(trips).set({ joinCode }).where(eq(trips.id, tripId));
    await afterChange(tripId, user, "trip.code", `${user.name} reset the invite link`);
    return { joinCode };
  });
}

export async function deleteTrip(tripId: string) {
  return run(async () => {
    await assertMember(tripId, { admin: true, allowClosed: true });
    await db.delete(trips).where(eq(trips.id, tripId));
    revalidatePath("/trips");
    return null;
  });
}
