"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";

const STORAGE_KEY = "lifeDashboard.v1";
const STATE_STORAGE_KEY = "lifeDashboard.state";
const STREAK_STORAGE_KEY = "lifeDashboard.streak";
const REFLECTION_STORAGE_KEY = "lifeDashboard.reflection";
const RECOMMENDATION_HISTORY_KEY = "lifeDashboard.recommendationHistory";
const MAX_ACTIONS_PER_CATEGORY = 3;
const MOOD_OPTIONS = ["😞", "😐", "🙂", "😄", "🔥"];
const ENERGY_OPTIONS = ["Low", "Medium", "High"];
const SLEEP_OPTIONS = ["Плохо", "Нормально", "Отлично"];

const CATEGORY_NAMES = [
  "Здоровье",
  "Финансы",
  "Работа",
  "Психология",
  "Отношения",
  "Развитие",
];

function createInitialCategories() {
  return CATEGORY_NAMES.map((name) => ({
    name,
    score: 5,
    actions: [],
  }));
}

function clampScore(score) {
  return Math.min(10, Math.max(1, score));
}

function createInitialDailyState() {
  return {
    mood: "🙂",
    energy: "Medium",
    sleep: "Нормально",
  };
}

function createInitialStreak() {
  return {
    current: 0,
    lastDate: "",
  };
}

function todayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function previousDateString(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() - 1);
  return date.toISOString().slice(0, 10);
}

function parseStreak(raw) {
  if (!raw || typeof raw !== "object") return createInitialStreak();
  return {
    current: Number.isFinite(Number(raw.current)) ? Math.max(0, Math.floor(Number(raw.current))) : 0,
    lastDate: typeof raw.lastDate === "string" ? raw.lastDate : "",
  };
}

function getScoreTone(score) {
  if (score < 5) return "bad";
  if (score <= 7) return "mid";
  return "good";
}

function normalizeCategories(input) {
  if (!Array.isArray(input)) return createInitialCategories();

  const byName = new Map();
  for (const item of input) {
    if (!item || typeof item !== "object" || typeof item.name !== "string") continue;
    byName.set(item.name, item);
  }

  return CATEGORY_NAMES.map((name) => {
    const source = byName.get(name);
    const parsedScore = Number(source?.score);
    const score = Number.isFinite(parsedScore) ? clampScore(Math.round(parsedScore)) : 5;
    const actions = Array.isArray(source?.actions)
      ? source.actions
          .filter((action) => action && typeof action === "object")
          .map((action) => ({
            id: typeof action.id === "string" ? action.id : `${Date.now()}-${Math.random()}`,
            text: typeof action.text === "string" ? action.text.trim() : "",
            done: Boolean(action.done),
          }))
          .filter((action) => action.text.length > 0)
          .slice(0, MAX_ACTIONS_PER_CATEGORY)
      : [];

    return { name, score, actions };
  });
}

export default function DashboardPage() {
  const [categories, setCategories] = useState(createInitialCategories);
  const [dailyState, setDailyState] = useState(createInitialDailyState);
  const [streak, setStreak] = useState(createInitialStreak);
  const [mode, setMode] = useState("Утро");
  const [reflectionText, setReflectionText] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [actionText, setActionText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(CATEGORY_NAMES[0]);
  const [formError, setFormError] = useState("");
  const [recommendation, setRecommendation] = useState([]);
  const [thoughtOfDay, setThoughtOfDay] = useState("");
  const [recommendationLoading, setRecommendationLoading] = useState(false);
  const [recommendationError, setRecommendationError] = useState("");
  const [recommendationHistory, setRecommendationHistory] = useState([]);
  const [justCompletedActionId, setJustCompletedActionId] = useState("");

  // Загрузка из localStorage только после монтирования (не при SSR)
  useEffect(() => {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        setCategories(normalizeCategories(JSON.parse(data)));
      }

      const stateRaw = localStorage.getItem(STATE_STORAGE_KEY);
      if (stateRaw) {
        const parsed = JSON.parse(stateRaw);
        setDailyState({
          mood: MOOD_OPTIONS.includes(parsed?.mood) ? parsed.mood : "🙂",
          energy: ENERGY_OPTIONS.includes(parsed?.energy) ? parsed.energy : "Medium",
          sleep: SLEEP_OPTIONS.includes(parsed?.sleep) ? parsed.sleep : "Нормально",
        });
      }

      const streakRaw = localStorage.getItem(STREAK_STORAGE_KEY);
      if (streakRaw) {
        setStreak(parseStreak(JSON.parse(streakRaw)));
      }

      const reflectionRaw = localStorage.getItem(REFLECTION_STORAGE_KEY);
      if (typeof reflectionRaw === "string") {
        setReflectionText(reflectionRaw);
      }

      const historyRaw = localStorage.getItem(RECOMMENDATION_HISTORY_KEY);
      if (historyRaw) {
        const parsedHistory = JSON.parse(historyRaw);
        if (Array.isArray(parsedHistory)) {
          setRecommendationHistory(
            parsedHistory.filter((line) => typeof line === "string").slice(-9)
          );
        }
      }
    } catch (error) {
      console.warn("Failed to load dashboard data:", error);
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isReady) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
    } catch (error) {
      console.error("Failed to save dashboard data:", error);
    }
  }, [categories, isReady]);

  useEffect(() => {
    if (!isReady) return;
    try {
      localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(dailyState));
    } catch (error) {
      console.error("Failed to save daily state:", error);
    }
  }, [dailyState, isReady]);

  useEffect(() => {
    if (!isReady) return;
    try {
      localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(streak));
    } catch (error) {
      console.error("Failed to save streak:", error);
    }
  }, [streak, isReady]);

  useEffect(() => {
    if (!isReady) return;
    try {
      localStorage.setItem(REFLECTION_STORAGE_KEY, reflectionText);
    } catch (error) {
      console.error("Failed to save reflection:", error);
    }
  }, [reflectionText, isReady]);

  useEffect(() => {
    if (!isReady) return;
    try {
      localStorage.setItem(RECOMMENDATION_HISTORY_KEY, JSON.stringify(recommendationHistory));
    } catch (error) {
      console.error("Failed to save recommendation history:", error);
    }
  }, [recommendationHistory, isReady]);

  const focus = useMemo(() => {
    if (categories.length === 0) {
      return { name: "—", score: 0 };
    }
    return categories.reduce((min, current) => (current.score < min.score ? current : min));
  }, [categories]);

  const allActions = useMemo(() => {
    return categories.flatMap((category) =>
      category.actions.map((action) => ({
        ...action,
        categoryName: category.name,
      }))
    );
  }, [categories]);

  const completedCount = useMemo(
    () => allActions.filter((action) => action.done).length,
    [allActions]
  );

  const progressPercent = allActions.length
    ? Math.round((completedCount / allActions.length) * 100)
    : 0;
  const isDayClosed = allActions.length > 0 && completedCount === allActions.length;

  const completedActions = useMemo(
    () => allActions.filter((action) => action.done),
    [allActions]
  );

  const mainAction = useMemo(() => {
    const weakestCategory = focus?.name;
    if (!weakestCategory) return null;

    const category = categories.find((item) => item.name === weakestCategory);
    if (!category) return null;

    const firstPending = category.actions.find((item) => !item.done);
    if (!firstPending) return null;

    return {
      text: firstPending.text,
      category: category.name,
    };
  }, [categories, focus]);

  const showAntiOverload = allActions.length > 5 && dailyState.energy === "Low";

  useEffect(() => {
    if (!isReady) return;

    const today = todayDateString();
    setStreak((prev) => {
      if (completedCount > 0) {
        if (!prev.lastDate) {
          return { current: 1, lastDate: today };
        }
        if (prev.lastDate === today) {
          return prev;
        }
        if (prev.lastDate === previousDateString(today)) {
          return { current: prev.current + 1, lastDate: today };
        }
        return { current: 1, lastDate: today };
      }

      if (prev.lastDate && prev.lastDate !== today && prev.lastDate !== previousDateString(today)) {
        return { current: 0, lastDate: prev.lastDate };
      }

      return prev;
    });
  }, [completedCount, isReady]);

  const updateCategoryScore = (categoryName, delta) => {
    setCategories((prev) =>
      prev.map((category) =>
        category.name === categoryName
          ? { ...category, score: clampScore(category.score + delta) }
          : category
      )
    );
  };

  const toggleAction = (categoryName, actionId) => {
    let becameDone = false;
    setCategories((prev) =>
      prev.map((category) => {
        if (category.name !== categoryName) return category;
        return {
          ...category,
          actions: category.actions.map((action) => {
            if (action.id !== actionId) return action;
            const nextDone = !action.done;
            if (nextDone) becameDone = true;
            return { ...action, done: nextDone };
          }),
        };
      })
    );
    if (becameDone) {
      setJustCompletedActionId(`${categoryName}-${actionId}`);
    }
  };

  useEffect(() => {
    if (!justCompletedActionId) return;
    const timer = window.setTimeout(() => setJustCompletedActionId(""), 450);
    return () => window.clearTimeout(timer);
  }, [justCompletedActionId]);

  const deleteAction = (categoryName, actionId) => {
    setCategories((prev) =>
      prev.map((category) =>
        category.name === categoryName
          ? {
              ...category,
              actions: category.actions.filter((action) => action.id !== actionId),
            }
          : category
      )
    );
  };

  const handleAddAction = (event) => {
    event.preventDefault();
    const text = actionText.trim();
    if (!text) {
      setFormError("Введите действие.");
      return;
    }

    const selected = categories.find((category) => category.name === selectedCategory);
    if (!selected) {
      setFormError("Категория не найдена.");
      return;
    }

    if (selected.actions.length >= MAX_ACTIONS_PER_CATEGORY) {
      setFormError(`В категории "${selectedCategory}" уже максимум 3 действия.`);
      return;
    }

    setCategories((prev) =>
      prev.map((category) =>
        category.name === selectedCategory
          ? {
              ...category,
              actions: [
                ...category.actions,
                { id: `${Date.now()}-${Math.random()}`, text, done: false },
              ],
            }
          : category
      )
    );

    setFormError("");
    setActionText("");
  };

  const handleGetRecommendation = async () => {
    setRecommendationLoading(true);
    setRecommendationError("");

    const actionsPayload = categories.flatMap((category) =>
      category.actions.map((action) => ({
        text: action.text,
        done: action.done,
        category: category.name,
      }))
    );

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: categories.map((item) => ({
            name: item.name,
            score: item.score,
          })),
          actions: actionsPayload,
          state: dailyState,
          previousAdvice: recommendationHistory,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Не удалось получить рекомендацию.");
      }

      if (!Array.isArray(data?.lines)) {
        throw new Error("Сервер вернул некорректный формат ответа.");
      }

      setRecommendation(data.lines.slice(0, 3));
      setThoughtOfDay(typeof data?.thought === "string" ? data.thought.trim() : "");
      setRecommendationHistory((prev) => [...prev, ...data.lines].slice(-9));
    } catch (error) {
      setRecommendation([]);
      setThoughtOfDay("");
      setRecommendationError(error?.message || "Ошибка запроса.");
    } finally {
      setRecommendationLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <section className={`${styles.card} ${styles.topBar}`}>
        <div className={styles.streakText}>🔥 Streak: {streak.current} дней</div>
        <div className={styles.modeToggle}>
          {["Утро", "Вечер"].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setMode(item)}
              className={`${styles.modeButton} ${mode === item ? styles.modeButtonActive : ""}`}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      <section className={`${styles.card} ${styles.todayState}`}>
        {mode === "Утро" ? (
          <>
            <h2 className={styles.todayTitle}>Сегодняшнее состояние</h2>
            <div className={styles.todayRow}>
              <div className={styles.stateGroup}>
                <span className={styles.stateLabel}>Настроение</span>
                <div className={styles.optionRow}>
                  {MOOD_OPTIONS.map((mood) => (
                    <button
                      key={mood}
                      type="button"
                      onClick={() => setDailyState((prev) => ({ ...prev, mood }))}
                      className={`${styles.optionButton} ${styles.emojiButton} ${
                        dailyState.mood === mood ? styles.optionButtonActive : ""
                      }`}
                    >
                      {mood}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.stateGroup}>
                <span className={styles.stateLabel}>Энергия</span>
                <div className={styles.optionRow}>
                  {ENERGY_OPTIONS.map((energy) => (
                    <button
                      key={energy}
                      type="button"
                      onClick={() => setDailyState((prev) => ({ ...prev, energy }))}
                      className={`${styles.optionButton} ${
                        dailyState.energy === energy ? styles.optionButtonActive : ""
                      }`}
                    >
                      {energy}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.stateGroup}>
                <span className={styles.stateLabel}>Сон</span>
                <div className={styles.optionRow}>
                  {SLEEP_OPTIONS.map((sleep) => (
                    <button
                      key={sleep}
                      type="button"
                      onClick={() => setDailyState((prev) => ({ ...prev, sleep }))}
                      className={`${styles.optionButton} ${
                        dailyState.sleep === sleep ? styles.optionButtonActive : ""
                      }`}
                    >
                      {sleep}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <h2 className={styles.todayTitle}>Вечерний режим</h2>
            <div className={styles.eveningSection}>
              <div>
                <p className={styles.stateLabel}>Выполненные действия</p>
                {completedActions.length > 0 ? (
                  <ul className={styles.eveningDoneList}>
                    {completedActions.map((action) => (
                      <li key={`${action.categoryName}-${action.id}`}>
                        {action.text} <span>({action.categoryName})</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.emptyText}>Сегодня пока нет выполненных действий.</p>
                )}
              </div>
              <div>
                <label className={styles.stateLabel} htmlFor="reflection">
                  Что получилось сегодня?
                </label>
                <input
                  id="reflection"
                  className={styles.input}
                  value={reflectionText}
                  onChange={(event) => setReflectionText(event.target.value)}
                  placeholder="Одна короткая мысль..."
                />
              </div>
            </div>
          </>
        )}
      </section>

      <div className={styles.container}>
        <section className={styles.leftColumn}>
          <h1 className={styles.title}>Life Command Center</h1>

          <div className={styles.categoryGrid}>
            {categories.map((category) => (
              <article
                key={category.name}
                className={`${styles.card} ${styles.categoryCard} ${
                  styles[getScoreTone(category.score)]
                }`}
              >
                <div className={styles.categoryHeader}>
                  <h2 className={styles.categoryTitle}>{category.name}</h2>
                  <span className={styles.score}>{category.score}/10</span>
                </div>

                <div className={styles.scoreControls}>
                  <button
                    type="button"
                    className={styles.scoreButton}
                    onClick={() => updateCategoryScore(category.name, -1)}
                    aria-label={`Уменьшить оценку ${category.name}`}
                  >
                    -
                  </button>
                  <button
                    type="button"
                    className={styles.scoreButton}
                    onClick={() => updateCategoryScore(category.name, 1)}
                    aria-label={`Увеличить оценку ${category.name}`}
                  >
                    +
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className={`${styles.card} ${styles.focusCard}`}>
            <p className={styles.focusText}>
              🔥 Фокус сегодня: {focus.name} ({focus.score}/10)
            </p>
          </div>

          <div className={`${styles.card} ${styles.mainActionCard}`}>
            <p className={styles.mainActionTitle}>🎯 Главное действие</p>
            {mainAction ? (
              <>
                <p className={styles.mainActionText}>{mainAction.text}</p>
                <p className={styles.actionCategory}>{mainAction.category}</p>
              </>
            ) : (
              <p className={styles.emptyText}>Нет невыполненных задач в самой слабой категории.</p>
            )}
          </div>
        </section>

        <section className={styles.rightColumn}>
          <div className={`${styles.card} ${styles.actionsPanel}`}>
            <div className={styles.panelTop}>
              <div className={`${styles.card} ${styles.recommendationCard}`}>
                <div className={styles.recommendationHeader}>
                  <h2 className={styles.recommendationTitle}>🎯 Сегодня</h2>
                  {mode === "Утро" ? (
                    <button
                      type="button"
                      className={styles.recommendationButton}
                      onClick={handleGetRecommendation}
                      disabled={recommendationLoading}
                    >
                      {recommendationLoading ? "Генерация..." : "Получить рекомендацию"}
                    </button>
                  ) : null}
                </div>

                {mode === "Утро" && recommendationError ? (
                  <p className={styles.recommendationError}>{recommendationError}</p>
                ) : null}

                {mode === "Утро" ? (
                  recommendation.length > 0 ? (
                    <ul className={styles.recommendationList}>
                      {recommendation.map((line, index) => (
                        <li key={`${line}-${index}`}>{line}</li>
                      ))}
                    </ul>
                  ) : !recommendationLoading && !recommendationError ? (
                    <p className={styles.recommendationHint}>
                      Нажмите кнопку, чтобы получить 1-2 шага и 1 риск на сегодня.
                    </p>
                  ) : null
                ) : (
                  <p className={styles.recommendationHint}>
                    Вечер: подведите итоги и зафиксируйте короткий вывод.
                  </p>
                )}
              </div>

              {thoughtOfDay ? (
                <div className={`${styles.card} ${styles.thoughtCard}`}>
                  <h3 className={styles.thoughtTitle}>💡 Мысль дня</h3>
                  <p className={styles.thoughtText}>{thoughtOfDay}</p>
                </div>
              ) : null}

              {showAntiOverload ? (
                <div className={`${styles.card} ${styles.warningCard}`}>
                  ⚠️ Упрости день — выбери максимум 3 задачи
                </div>
              ) : null}

              <div className={`${styles.card} ${styles.progressPanel}`}>
                <p className={styles.progressMainText}>
                  Выполнено: {completedCount} / {allActions.length}
                </p>
                <div className={styles.progressTrack}>
                  <div
                    className={styles.progressBar}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                {isDayClosed ? <p className={styles.dayClosed}>🎉 День закрыт</p> : null}
              </div>

              <form className={styles.addForm} onSubmit={handleAddAction}>
                <input
                  value={actionText}
                  onChange={(event) => setActionText(event.target.value)}
                  className={styles.input}
                  placeholder="Новое действие..."
                />
                <select
                  value={selectedCategory}
                  onChange={(event) => setSelectedCategory(event.target.value)}
                  className={styles.select}
                >
                  {CATEGORY_NAMES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <button type="submit" className={styles.addButton}>
                  Добавить
                </button>
              </form>

              {formError ? <p className={styles.errorText}>{formError}</p> : null}
            </div>

            <div className={styles.actionsList}>
              {allActions.length === 0 ? (
                <p className={styles.emptyText}>Добавь первое действие</p>
              ) : null}

              {allActions.map((action) => (
                <div
                  key={`${action.categoryName}-${action.id}`}
                  className={`${styles.actionItem} ${action.done ? styles.actionDone : ""} ${
                    justCompletedActionId === `${action.categoryName}-${action.id}`
                      ? styles.actionJustDone
                      : ""
                  }`}
                >
                  <button
                    type="button"
                    className={`${styles.checkbox} ${action.done ? styles.checkboxDone : ""}`}
                    onClick={() => toggleAction(action.categoryName, action.id)}
                    aria-label={action.done ? "Отметить как невыполненное" : "Отметить как выполненное"}
                  >
                    {action.done ? "✓" : ""}
                  </button>

                  <div className={styles.actionContent}>
                    <p className={styles.actionText}>{action.text}</p>
                    <p className={styles.actionCategory}>{action.categoryName}</p>
                  </div>

                  <button
                    type="button"
                    className={styles.deleteButton}
                    onClick={() => deleteAction(action.categoryName, action.id)}
                    aria-label={`Удалить действие ${action.text}`}
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

