"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { LoaderCircle, MessageCircle, Sparkles } from "lucide-react";
import type { Message, MessagesResponse } from "@/types/message";

const PAGE_SIZE = 20;
const POLL_INTERVAL_MS = 15_000;

function sortMessages(messages: Message[]) {
  return [...messages].sort(
    (first, second) =>
      new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime() ||
      second.id - first.id,
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function MessageBoard() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [firstname, setFirstname] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [loadError, setLoadError] = useState(false);

  const canPublish =
    firstname.trim().length > 0 &&
    firstname.trim().length <= 100 &&
    content.trim().length > 0 &&
    content.length <= 280 &&
    !publishing;

  const visibleCount = messages.length;

  const fetchLatest = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(`/api/messages?page=1&limit=${PAGE_SIZE}`, {
      cache: "no-store",
      signal,
    });
    if (!response.ok) throw new Error("messages-fetch-failed");
    const data = (await response.json()) as MessagesResponse;
    setMessages((current) => {
      const byId = new Map(current.map((message) => [message.id, message]));
      for (const message of data.messages) byId.set(message.id, message);
      return sortMessages(Array.from(byId.values()));
    });
    setTotal(data.total);
    setHasMore(data.total > Math.max(visibleCount, data.messages.length));
    setLoadError(false);
  }, [visibleCount]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchLatest(controller.signal)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [fetchLatest]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void fetchLatest().catch(() => {
        // Keep the last successfully loaded messages visible during brief network failures.
      });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [fetchLatest]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canPublish) return;

    setPublishing(true);
    setNotice(null);
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstname, content }),
      });
      const result = (await response.json()) as {
        message?: Message;
        error?: string;
      };

      if (!response.ok || !result.message) {
        throw new Error(result.error ?? "La publication a échoué.");
      }

      const publishedMessage = result.message;
      setMessages((current) =>
        sortMessages([
          publishedMessage,
          ...current.filter((item) => item.id !== publishedMessage.id),
        ]),
      );
      setTotal((current) => current + 1);
      setFirstname("");
      setContent("");
      setNotice({ type: "success", text: "Ton message est sur le Mur !" });
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : "Une erreur est survenue.",
      });
    } finally {
      setPublishing(false);
    }
  }

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const response = await fetch(
        `/api/messages?page=${nextPage}&limit=${PAGE_SIZE}`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("messages-fetch-failed");
      const data = (await response.json()) as MessagesResponse;
      setMessages((current) => {
        const byId = new Map(current.map((message) => [message.id, message]));
        for (const message of data.messages) byId.set(message.id, message);
        return sortMessages(Array.from(byId.values()));
      });
      setPage(nextPage);
      setHasMore(data.total > visibleCount + data.messages.length);
    } catch {
      setNotice({ type: "error", text: "Impossible de charger plus de messages." });
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <main className="min-h-screen px-4 pb-8 pt-10 sm:px-6 sm:pt-14">
      <div className="mx-auto w-full max-w-[680px]">
        <header className="mb-8 text-center text-white sm:mb-10">
          <div className="mx-auto mb-4 flex h-[68px] w-[68px] items-center justify-center rounded-[23px] border border-white/25 bg-white/15 shadow-lg shadow-indigo-950/10 backdrop-blur-sm">
            <MessageCircle aria-hidden="true" className="h-9 w-9 fill-white/20 stroke-[1.7]" />
          </div>
          <h1 className="text-[2.65rem] font-extrabold leading-none tracking-tight drop-shadow-sm sm:text-5xl">
            Le Mur
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-white/85 sm:text-base">
            Laisse un message, il apparaîtra pour tout le monde en direct{" "}
            <span aria-hidden="true">✨</span>
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-white/95 backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.8)]" />
            <span>
              <strong className="font-bold">{total}</strong>{" "}
              {total === 1 ? "message partagé" : "messages partagés"}
            </span>
          </div>
        </header>

        <section
          aria-labelledby="write-title"
          className="rounded-[24px] border border-white/70 bg-white p-5 shadow-[0_20px_65px_rgba(35,24,112,0.2)] sm:p-7"
        >
          <div className="mb-5">
            <h2 id="write-title" className="text-lg font-bold tracking-tight text-[#27233d]">
              À toi de laisser ta trace
            </h2>
            <p className="mt-1 text-sm text-[#88869a]">Un petit mot peut illuminer la journée.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="firstname" className="mb-1.5 block text-sm font-semibold text-[#454258]">
                Ton prénom
              </label>
              <input
                id="firstname"
                name="firstname"
                autoComplete="given-name"
                maxLength={100}
                value={firstname}
                onChange={(event) => setFirstname(event.target.value)}
                placeholder="Ton prénom"
                required
                className="w-full rounded-xl border border-[#e7e5ef] bg-[#fbfaff] px-4 py-3 text-sm text-[#29263d] outline-none transition placeholder:text-[#aaa8b8] focus:border-[#8c79ed] focus:ring-4 focus:ring-[#8c79ed]/10"
              />
            </div>

            <div>
              <label htmlFor="content" className="mb-1.5 block text-sm font-semibold text-[#454258]">
                Ton message
              </label>
              <textarea
                id="content"
                name="content"
                maxLength={280}
                rows={4}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="Écris ton message..."
                required
                className="w-full resize-y rounded-xl border border-[#e7e5ef] bg-[#fbfaff] px-4 py-3 text-sm leading-6 text-[#29263d] outline-none transition placeholder:text-[#aaa8b8] focus:border-[#8c79ed] focus:ring-4 focus:ring-[#8c79ed]/10"
              />
              <div className="mt-1.5 flex justify-end">
                <span
                  aria-live="polite"
                  className={`text-xs ${content.length > 260 ? "font-semibold text-[#7758d9]" : "text-[#9997a8]"}`}
                >
                  {content.length}/280
                </span>
              </div>
            </div>

            {notice && (
              <p
                role="status"
                className={`rounded-lg px-3 py-2 text-sm ${
                  notice.type === "success"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {notice.text}
              </p>
            )}

            <button
              type="submit"
              disabled={!canPublish}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7160e8] to-[#9761e9] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(117,91,220,0.25)] transition hover:brightness-105 hover:shadow-[0_10px_22px_rgba(117,91,220,0.32)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              {publishing ? (
                <>
                  <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Publication...
                </>
              ) : (
                "Publier 🚀"
              )}
            </button>
          </form>
        </section>

        <section aria-label="Messages publiés" className="mt-8">
          <div className="mb-4 flex items-center justify-between px-1 text-white">
            <h2 className="text-lg font-bold tracking-tight">Les derniers mots</h2>
            <span className="text-xs text-white/70">
              {visibleCount > 0 ? `${visibleCount} affichés` : ""}
            </span>
          </div>

          {loading ? (
            <div className="flex justify-center py-12 text-white/80" role="status">
              <LoaderCircle aria-label="Chargement des messages" className="h-6 w-6 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <div className="rounded-2xl border border-white/20 bg-white/10 px-5 py-10 text-center text-sm text-white/90 backdrop-blur-sm">
              {loadError ? (
                <p>Impossible de charger les messages. Vérifie ta connexion et réessaie.</p>
              ) : (
                <p>
                  Personne n&apos;a encore écrit... sois le premier !{" "}
                  <span aria-hidden="true">👀</span>
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((message, index) => (
                <article
                  key={message.id}
                  className="float-in rounded-2xl border border-white/70 bg-white p-4 shadow-[0_8px_28px_rgba(35,24,112,0.12)] sm:p-5"
                  style={{ animationDelay: `${Math.min(index, 6) * 35}ms` }}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#806eea] to-[#ab73e7] text-sm font-bold text-white">
                      {message.firstname.charAt(0).toLocaleUpperCase("fr-FR")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <h3 className="truncate text-sm font-bold text-[#302c47]">
                          {message.firstname}
                        </h3>
                        <time
                          dateTime={message.createdAt}
                          className="text-xs text-[#9b99a9]"
                        >
                          {formatDate(message.createdAt)}
                        </time>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#5b586d]">
                        {message.content}
                      </p>
                    </div>
                  </div>
                </article>
              ))}

              {hasMore && (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="mx-auto flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
                >
                  {loadingMore && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
                  Voir les messages précédents
                </button>
              )}
            </div>
          )}
        </section>

        <footer className="mt-9 flex items-center justify-center gap-1.5 pb-2 text-xs text-white/75">
          Fait avec <span aria-label="amour">❤️</span>
          <span className="px-1 text-white/50">·</span>
          <span>Next.js + MySQL</span>
          <Sparkles aria-hidden="true" className="ml-1 h-3.5 w-3.5 text-white/70" />
        </footer>
      </div>
    </main>
  );
}
