import { describe, expect, it } from "vitest";
import { serviceRequestDraftSchema } from "@buatkerja/validation";
import { canCancel, checkAttachment, reviewActionsFor } from "./requests";
import { createFakeRequestsRepository } from "./testing";

const draft = serviceRequestDraftSchema.parse({
  category_id: "11111111-1111-4111-8111-111111111111",
  property_id: "22222222-2222-4222-8222-222222222222",
  title: "Leaking sink",
  description: "Water drips under the kitchen sink.",
});

describe("attachments", () => {
  it("accepts images and pdf under 10 MB", () => {
    expect(
      checkAttachment({ name: "a.jpg", type: "image/jpeg", size: 1000 }),
    ).toBeNull();
  });
  it("rejects other types, empty and oversized files", () => {
    expect(
      checkAttachment({
        name: "a.exe",
        type: "application/x-msdownload",
        size: 10,
      }),
    ).toMatch(/JPG/);
    expect(
      checkAttachment({ name: "a.png", type: "image/png", size: 0 }),
    ).toMatch(/empty/);
    expect(
      checkAttachment({ name: "a.png", type: "image/png", size: 10_485_761 }),
    ).toMatch(/10 MB/);
  });
});

describe("review actions", () => {
  it("only offers sensible actions", () => {
    expect(reviewActionsFor("submitted")).toContain("start_review");
    expect(reviewActionsFor("draft")).toEqual([]);
    expect(reviewActionsFor("closed")).toEqual([]);
  });
});

describe("request flow (fake repository)", () => {
  it("draft -> submit -> inbox -> review", async () => {
    const repo = createFakeRequestsRepository();
    const saved = await repo.saveDraft(draft);
    if (!saved.ok) throw new Error("save failed");
    expect(
      (await repo.listInbox()).ok && (await repo.listInbox()),
    ).toMatchObject({ data: [] }); // drafts hidden from inbox
    expect((await repo.submit(saved.data.id)).ok).toBe(true);
    const inbox = await repo.listInbox();
    expect(inbox.ok && inbox.data).toHaveLength(1);
    expect((await repo.review(saved.data.id, "request_info")).ok).toBe(false); // note required
    expect(
      (await repo.review(saved.data.id, "request_info", "Which tap?")).ok,
    ).toBe(true);
    expect((await repo.review(saved.data.id, "request_info", "again")).ok).toBe(
      false,
    ); // wrong state
  });
  it("cannot submit a too-short description", async () => {
    const repo = createFakeRequestsRepository();
    const saved = await repo.saveDraft({ ...draft, description: "short" });
    if (!saved.ok) throw new Error("save failed");
    expect((await repo.submit(saved.data.id)).ok).toBe(false);
  });
});

describe("canCancel", () => {
  it("matches the database rule", () => {
    expect(canCancel("quoted")).toBe(true);
    expect(canCancel("approved")).toBe(true);
    expect(canCancel("booked")).toBe(false);
    expect(canCancel("completed")).toBe(false);
  });
});
