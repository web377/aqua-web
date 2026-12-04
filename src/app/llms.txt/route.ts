import { textoLlms } from "@/lib/seo/llms";

export function GET() {
  return new Response(textoLlms(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
