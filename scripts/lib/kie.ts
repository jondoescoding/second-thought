/** Minimal Kie API client for Nano Banana 2. Reads KIE_API_KEY (or KIE_CODEX, its Infisical name). */
import { z } from "zod";

const API = "https://api.kie.ai/api/v1/jobs";
export const MODEL = "nano-banana-2";

const CreateSchema = z.object({ code: z.number(), msg: z.string(), data: z.object({ taskId: z.string() }).nullable() });
const RecordSchema = z.object({
  code: z.number(),
  msg: z.string(),
  data: z.object({ state: z.string(), resultJson: z.string().nullable().optional(), failMsg: z.string().nullable().optional() }).nullable(),
});
const ResultSchema = z.object({ resultUrls: z.array(z.string().url()).min(1) });

export type Aspect = "1:1" | "4:3" | "16:9" | "21:9" | "3:2";

function apiKey(): string {
  const key = process.env["KIE_API_KEY"] ?? process.env["KIE_CODEX"];
  if (!key) throw new Error("KIE_API_KEY (or KIE_CODEX) is not set");
  return key;
}

export async function createTask({ prompt, aspect, refs, resolution = "1K" }: { prompt: string; aspect: Aspect; refs: readonly string[]; resolution?: "1K" | "2K" | "4K" }): Promise<string> {
  const res = await fetch(`${API}/createTask`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, input: { prompt, image_input: refs, aspect_ratio: aspect, resolution, output_format: "png" } }),
  });
  const body = CreateSchema.parse(await res.json());
  if (body.code !== 200 || body.data === null) throw new Error(`createTask failed: ${body.code} ${body.msg}`);
  return body.data.taskId;
}

export async function waitForResult(taskId: string, { tries = 150, everyMs = 4000 }: { tries?: number; everyMs?: number } = {}): Promise<string> {
  for (let i = 0; i < tries; i++) {
    await new Promise((r) => setTimeout(r, everyMs));
    const res = await fetch(`${API}/recordInfo?taskId=${encodeURIComponent(taskId)}`, { headers: { Authorization: `Bearer ${apiKey()}` } });
    const body = RecordSchema.parse(await res.json());
    const state = body.data?.state ?? "unknown";
    if (state === "success") {
      const url = ResultSchema.parse(JSON.parse(body.data?.resultJson ?? "{}")).resultUrls[0];
      if (!url) throw new Error("no result url");
      return url;
    }
    if (state === "fail") throw new Error(`task failed: ${body.data?.failMsg ?? "unknown"}`);
  }
  throw new Error(`task ${taskId} timed out`);
}

export async function download(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
