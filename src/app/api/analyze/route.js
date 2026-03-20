import OpenAI from "openai";

function buildPrompt(payload) {
  const categoriesText = payload.categories
    .map((item) => `- ${item.name}: ${item.score}/10`)
    .join("\n");

  const actionsText =
    payload.actions.length > 0
      ? payload.actions
          .map(
            (action) =>
              `- [${action.done ? "done" : "todo"}] ${action.text} (${action.category})`
          )
          .join("\n")
      : "- Нет действий";

  const previousAdviceText =
    payload.previousAdvice.length > 0
      ? payload.previousAdvice.map((line) => `- ${line}`).join("\n")
      : "- Нет прошлых советов";

  return `Ты коуч.

Учитывай:
- категории и оценки
- действия
- состояние (mood, energy, sleep)

ВАЖНО:
- не повторяй прошлые советы
- дай 1-2 конкретных действия
- дай 1 риск

Пиши коротко.
Максимум 3 пункта.
Каждый пункт с новой строки.
Если нужно, в одном пункте укажи что исключить сегодня.

Прошлые советы:
${previousAdviceText}

ДАННЫЕ:
Категории:
${categoriesText}

Действия:
${actionsText}

Состояние:
- mood: ${payload.state.mood}
- energy: ${payload.state.energy}
- sleep: ${payload.state.sleep}`;
}

function buildThoughtPrompt(state) {
  return `Сформулируй одну короткую мысль дня (1-2 строки).
Она должна зависеть от состояния:
- mood: ${state.mood}
- energy: ${state.energy}
- sleep: ${state.sleep}

Не используй банальные цитаты.
Пиши конкретно и свежо.`;
}

function normalizeResponse(text, limit = 3) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, limit);

  return lines.length > 0 ? lines : ["1) Сделай один небольшой шаг в самой слабой категории."];
}

export async function POST(req) {
  try {
    const body = await req.json();

    const categories = Array.isArray(body?.categories)
      ? body.categories
          .filter((item) => item && typeof item.name === "string")
          .map((item) => ({
            name: item.name,
            score: Number(item.score) || 0,
          }))
      : [];

    const actions = Array.isArray(body?.actions)
      ? body.actions
          .filter((item) => item && typeof item.text === "string")
          .map((item) => ({
            text: item.text.trim(),
            done: Boolean(item.done),
            category: typeof item.category === "string" ? item.category : "Без категории",
          }))
          .filter((item) => item.text.length > 0)
      : [];

    const state = {
      mood: typeof body?.state?.mood === "string" ? body.state.mood : "🙂",
      energy: typeof body?.state?.energy === "string" ? body.state.energy : "Medium",
      sleep: typeof body?.state?.sleep === "string" ? body.state.sleep : "Нормально",
    };
    const previousAdvice = Array.isArray(body?.previousAdvice)
      ? body.previousAdvice.filter((item) => typeof item === "string").slice(-9)
      : [];

    if (categories.length === 0) {
      return Response.json({ error: "Нет данных по категориям." }, { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return Response.json(
        { error: "Сервер не настроен: отсутствует OPENAI_API_KEY." },
        { status: 500 }
      );
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const completion = await client.responses.create({
      model: "gpt-4o-mini",
      input: buildPrompt({ categories, actions, state, previousAdvice }),
    });

    const thoughtCompletion = await client.responses.create({
      model: "gpt-4o-mini",
      input: buildThoughtPrompt(state),
    });

    const rawText = completion.output_text?.trim() || "";
    const lines = normalizeResponse(rawText);
    const thought = normalizeResponse(thoughtCompletion.output_text?.trim() || "", 1)[0];

    return Response.json({ lines, thought });
  } catch (error) {
    console.error("ANALYZE API ERROR:", error);
    return Response.json({ error: error?.message || "Ошибка сервера" }, { status: 500 });
  }
}
