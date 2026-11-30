// Função do Supabase que lê a foto do romaneio (RQ.GP.19) com o Claude.
// Segredos necessários (Edge Functions > Secrets): ANTHROPIC_API_KEY e FOTO_CODIGO.
import Anthropic from "npm:@anthropic-ai/sdk";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-codigo",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const num = { type: "integer" };
const coleta = {
  type: "object",
  additionalProperties: false,
  required: ["cx", "av", "B", "C", "def", "dcama", "dninho", "super", "peq", "trinc", "queb"],
  properties: { cx: num, av: num, B: num, C: num, def: num, dcama: num, dninho: num, super: num, peq: num, trinc: num, queb: num },
};
const oito = { type: "array", items: num };
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["aviario", "data", "coletas", "camaCol", "mortBox", "escrito", "duvidas"],
  properties: {
    aviario: { type: "string", description: "Número do galpão/aviário escrito na folha, ex. '57'. Vazio se não der para ler." },
    data: { type: "string", description: "Data da folha no formato AAAA-MM-DD. Vazio se não der para ler." },
    coletas: { type: "array", items: coleta, description: "Uma entrada por coluna de coleta preenchida (1ª, 2ª, ...)." },
    camaCol: { type: "array", items: num, description: "Números da linha 'Coletas de cama', na ordem." },
    mortBox: {
      type: "object", additionalProperties: false, required: ["F", "M"],
      properties: { F: oito, M: oito },
    },
    escrito: {
      type: "object", additionalProperties: false,
      required: ["A", "B", "C", "incubaveis", "comerciais", "trinc", "queb", "total", "postura"],
      description: "Totais que a pessoa escreveu na coluna Total e a % de postura das observações. 0 se em branco.",
      properties: { A: num, B: num, C: num, incubaveis: num, comerciais: num, trinc: num, queb: num, total: num, postura: { type: "number" } },
    },
    duvidas: { type: "array", items: { type: "string" }, description: "Frases curtas em português sobre números riscados, ilegíveis ou que não fecham." },
  },
};

const PROMPT = `Esta é a foto de um "Romaneio de Coleta de Ovos" (RQ.GP.19) preenchido à mão numa granja de matrizes. A foto pode estar de lado.

Como a folha funciona:
- Cada coluna 1ª, 2ª, 3ª... é uma coleta do dia. Linhas: Ovos Bons (Tipo A), Cama incubáveis (Tipo B, lixado), Sujos de ninho (Tipo C, lavado), Defeituosos, Descarte de cama, Descarte de ninho, Ovos super, Ovos pequenos, Trincados, Quebrados.
- Ovos bons são anotados em CAIXAS de 240 ovos, às vezes com ovos soltos: "8cx", "4", "120 ovos". Em cada coleta, ponha as caixas em cx e os ovos soltos em av. Um cabeçalho como "19cx 17 ovos" ou "20+32" resume o dia (caixas + soltos).
- As outras linhas são contagens de ovos.
- "Coletas de cama" (no topo, 1ª a 30ª) é uma linha separada de números.
- Mortalidade: tabela Box 1 a 8, colunas Fêmea e Macho. Devolva 8 números em F e 8 em M (0 onde vazio). Ignore a linha TOTAL.
- A coluna Total e as Observações (postura %, ex. 67,08) são o que a pessoa calculou: copie em "escrito".

Regras:
- Copie os números como estão na folha, coluna por coluna. Não invente. Célula vazia = 0.
- Números riscados: use o que ficou valendo (o que não está riscado) e registre em duvidas.
- Confira as contas: A = caixas×240 + soltos; incubáveis = A+B+C; total = incubáveis + comerciais + trincados + quebrados. Se algo não fechar, diga em duvidas onde está a diferença, de forma curta e simples.
- Rabiscos de conta na margem não fazem parte da folha.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "use POST" }, 405);
  const codigo = Deno.env.get("FOTO_CODIGO");
  if (!codigo || req.headers.get("x-codigo") !== codigo) return json({ erro: "codigo" }, 401);

  let body: { imagem?: string; tipo?: string };
  try { body = await req.json(); } catch { return json({ erro: "corpo inválido" }, 400); }
  if (!body.imagem || body.imagem.length > 7_000_000) return json({ erro: "imagem ausente ou grande demais" }, 400);
  const mediaType = body.tipo === "image/png" ? "image/png" : "image/jpeg";

  const client = new Anthropic(); // lê ANTHROPIC_API_KEY
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "high", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: body.imagem } },
          { type: "text", text: PROMPT },
        ],
      }],
    } as any);
    if (response.stop_reason === "refusal") return json({ erro: "recusado" }, 422);
    if (response.stop_reason === "max_tokens") return json({ erro: "resposta cortada" }, 502);
    const texto = response.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    return json({ ok: true, leitura: JSON.parse(texto), uso: response.usage });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ erro: "muitas fotos de uma vez, tente em 1 minuto" }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ erro: "chave da Anthropic inválida" }, 500);
    if (e instanceof Anthropic.APIError) return json({ erro: "erro da Anthropic " + e.status }, 502);
    return json({ erro: String(e) }, 500);
  }
});
