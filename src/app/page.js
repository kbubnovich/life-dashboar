"use client";

import { useState } from "react";

export default function Home() {
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Введите описание команды.");
      setResult("");
      return;
    }

    setLoading(true);
    setError("");
    setResult("");

    try {
      const res = await fetch("/api/summary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: trimmed }),
      });

      // Сервер всегда должен возвращать JSON, но на случай сбоев парсинга делаем fallback.
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        const message =
          data?.error || `Ошибка сервера (${res.status}). Попробуйте ещё раз.`;
        throw new Error(message);
      }

      if (typeof data?.result === "string" && data.result.trim()) {
        setResult(data.result);
      } else if (typeof data?.error === "string" && data.error.trim()) {
        setError(data.error);
      } else {
        throw new Error("Сервер вернул неожиданный ответ.");
      }
    } catch (e) {
      console.error(e);
      setError(e?.message || "Ошибка запроса");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ padding: 40, maxWidth: 900, margin: "0 auto" }}>
      <h1 style={{ marginBottom: 10 }}>RetroGenerator 2.0</h1>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Опиши проблему команды тут..."
        style={{ width: "100%", height: 150, marginTop: 20 }}
      />

      <button
        onClick={handleSubmit}
        disabled={loading}
        style={{
          marginTop: 20,
          opacity: loading ? 0.7 : 1,
          cursor: loading ? "not-allowed" : "pointer",
          padding: "10px 14px",
          borderRadius: 10,
          border: "1px solid rgba(0,0,0,0.15)",
          background: "rgba(0,0,0,0.04)",
        }}
      >
        {loading ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <span
              className="animate-spin"
              style={{
                width: 16,
                height: 16,
                borderRadius: "50%",
                border: "2px solid rgba(0,0,0,0.15)",
                borderTopColor: "rgba(0,0,0,0.6)",
              }}
            />
            Генерирую...
          </span>
        ) : (
          "Сделать summary"
        )}
      </button>

      {error ? (
        <div
          style={{
            marginTop: 24,
            padding: 14,
            borderRadius: 12,
            border: "1px solid rgba(220, 38, 38, 0.35)",
            background: "rgba(220, 38, 38, 0.06)",
          }}
        >
          <div style={{ fontWeight: 700, color: "#b91c1c" }}>Ошибка</div>
          <div style={{ marginTop: 6, whiteSpace: "pre-wrap", color: "#991b1b" }}>
            {error}
          </div>
        </div>
      ) : null}

      {loading ? (
        <div
          style={{
            marginTop: 24,
            padding: 14,
            borderRadius: 12,
            border: "1px solid rgba(0,0,0,0.12)",
            background: "rgba(0,0,0,0.02)",
          }}
        >
          <div style={{ fontWeight: 700 }}>Генерирую ретроспективу</div>
          <div style={{ marginTop: 8, opacity: 0.85 }}>
            Подождите пару секунд — это может занять время.
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 30 }}>
          <h3>Результат:</h3>
          <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{result}</p>
        </div>
      )}
    </main>
  );
}