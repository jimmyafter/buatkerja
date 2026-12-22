import { describe, expect, it } from "vitest";
import { createFakeRequestsRepository } from "@buatkerja/data/testing";
import { saveOrSubmitRequest } from "./submit-flow";

const values = {
  category_id: "11111111-1111-4111-8111-111111111111",
  property_id: "22222222-2222-4222-8222-222222222222",
  title: "Leaking sink",
  description: "Water drips under the kitchen sink.",
  urgency: "normal",
  preferred_from: "",
  preferred_to: "",
  contact_name: "",
  contact_phone: "",
};
const photo = {
  name: "a.jpg",
  type: "image/jpeg",
  size: 1000,
  data: new Blob(["x"]),
};

describe("saveOrSubmitRequest", () => {
  it("submits a valid request with a photo", async () => {
    const repo = createFakeRequestsRepository();
    const r = await saveOrSubmitRequest(repo, values, [photo], "submit");
    expect(r).toMatchObject({ ok: true, submitted: true });
    expect([...repo.rows.values()][0]?.status).toBe("submitted");
    expect([...repo.rows.values()][0]?.attachments).toHaveLength(1);
  });
  it("saves a draft with only a title-level detail", async () => {
    const repo = createFakeRequestsRepository();
    const r = await saveOrSubmitRequest(
      repo,
      { ...values, description: "" },
      [],
      "draft",
    );
    expect(r).toMatchObject({ ok: true, submitted: false });
  });
  it("blocks submit with short description and shows field error", async () => {
    const repo = createFakeRequestsRepository();
    const r = await saveOrSubmitRequest(
      repo,
      { ...values, description: "short" },
      [],
      "submit",
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors?.description).toMatch(/at least 10/);
    expect(repo.rows.size).toBe(0);
  });
  it("rejects a bad file before saving anything", async () => {
    const repo = createFakeRequestsRepository();
    const r = await saveOrSubmitRequest(
      repo,
      values,
      [{ ...photo, type: "video/mp4" }],
      "submit",
    );
    expect(r.ok).toBe(false);
    expect(repo.rows.size).toBe(0);
  });
  it("keeps the draft when submit fails and says so", async () => {
    const repo = createFakeRequestsRepository();
    repo.submit = async () => ({
      ok: false,
      error: { kind: "rule", message: "no category" },
    });
    const r = await saveOrSubmitRequest(repo, values, [], "submit");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/draft is saved/);
    expect(repo.rows.size).toBe(1);
  });
});
