import OpenAI from "openai";

export async function POST(req) {
  try {
    let body = null;
    try {
      body = await req.json();
    } catch {
      body = null;
    }

    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) {
      return Response.json(
        { error: "Поле `text` обязательно и не может быть пустым." },
        { status: 400 }
      );
    }

    if (!process.env.OPENAI_API_KEY) {
      return Response.json(
        {
          error:
            "Сервер не настроен: отсутствует `OPENAI_API_KEY` в переменных окружения.",
        },
        { status: 500 }
      );
    }

    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const completion = await client.responses.create({
      model: "gpt-4o-mini",
      input: `по описанному состоянию команды сгенерируй как эекспертный ажджайл коуч лучшую ретросперктиву которая поможет команде:\n${text}`,
    });

    return Response.json({
      result: completion.output[0].content[0].text,
    });

  } catch (e) {
    console.error("API ERROR:", e);

    return Response.json({
      error: e?.message || "Ошибка сервера",
    }, { status: 500 });
  }
}