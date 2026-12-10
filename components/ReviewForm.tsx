"use client";

import { useState } from "react";
import { saveReview } from "@/app/actions";
import { fmtDate } from "@/lib/format";
import ActionForm from "./ActionForm";
import Submit from "./Submit";
import { BottomBar } from "./Header";

export const FREQUENCIES = [
  { key: "DAILY", label: "Todo dia" },
  { key: "WEEKLY", label: "Algumas vezes por semana" },
  { key: "RARELY", label: "Raramente" },
];

export const FEATURES = [
  { key: "VENDAS", label: "Anotar vendas" },
  { key: "COBRANCA", label: "Cobrança no WhatsApp" },
  { key: "PAGAMENTOS", label: "Pagamentos" },
  { key: "PRODUTOS", label: "Produtos" },
  { key: "DESPESAS", label: "Despesas" },
  { key: "FINANCEIRO", label: "Financeiro" },
  { key: "ENVIOS", label: "Envios" },
];

export const LIKES = [
  { key: "FACIL", label: "Fácil de usar" },
  { key: "RAPIDO", label: "Rápido de anotar" },
  { key: "PIX", label: "Cobrança com PIX" },
  { key: "DEVEDORES", label: "Ver quem deve" },
  { key: "LUCRO", label: "Lucro do mês" },
  { key: "VISUAL", label: "Visual bonito" },
];

type Review = {
  score: number | null;
  frequency: string;
  features: string[];
  likes: string[];
  suggestion: string;
  updatedAt: Date;
} | null;

function npsText(score: number) {
  if (score >= 9) return { text: "Que bom! Obrigado pela confiança.", cls: "text-accent" };
  if (score >= 7) return { text: "Valeu! Conta o que falta pra virar 10.", cls: "text-muted" };
  return { text: "Poxa. Me conta abaixo o que dá pra melhorar.", cls: "text-warn" };
}

export default function ReviewForm({
  review,
  shippingEnabled,
}: {
  review: Review;
  shippingEnabled: boolean;
}) {
  const [score, setScore] = useState<number | null>(review?.score ?? null);
  const [frequency, setFrequency] = useState(review?.frequency ?? "");
  const [features, setFeatures] = useState(() => new Set(review?.features ?? []));
  const [likes, setLikes] = useState(() => new Set(review?.likes ?? []));

  function toggleFeature(key: string) {
    setFeatures((s) => {
      const n = new Set(s);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });
  }

  function toggleLike(key: string) {
    setLikes((s) => {
      const n = new Set(s);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });
  }

  const featureList = FEATURES.filter((f) => f.key !== "ENVIOS" || shippingEnabled);
  const nps = score !== null ? npsText(score) : null;

  return (
    <ActionForm action={saveReview} className="flex flex-col gap-3.5">
      <input type="hidden" name="score" value={score ?? ""} />
      <input type="hidden" name="frequency" value={frequency} />
      <input type="hidden" name="features" value={[...features].join(",")} />
      <input type="hidden" name="likes" value={[...likes].join(",")} />

      {/* NPS */}
      <fieldset className="card flex flex-col gap-3 p-3.5">
        <legend className="contents">
          <span className="block text-[15px] font-semibold">
            De 0 a 10, quanto você indicaria o Caderninho pra alguém que vende?
          </span>
        </legend>
        <div className="grid grid-cols-6 gap-1.5" role="radiogroup" aria-label="Nota de 0 a 10">
          {Array.from({ length: 11 }, (_, n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={score === n}
              onClick={() => setScore(score === n ? null : n)}
              className={`num h-11 rounded-[10px] border text-base font-semibold transition-colors ${
                score === n ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="flex justify-between text-[11px] text-muted">
          <span>0 · nada provável</span>
          <span>10 · com certeza</span>
        </div>
        {nps && <span className={`text-[13px] font-medium ${nps.cls}`}>{nps.text}</span>}
      </fieldset>

      {/* Frequência */}
      <div className="card flex flex-col gap-3 p-3.5">
        <span className="text-[15px] font-semibold">Com que frequência você usa?</span>
        <div className="grid grid-cols-3 rounded-xl bg-segment p-1" role="radiogroup" aria-label="Frequência de uso">
          {FREQUENCIES.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={frequency === f.key}
              onClick={() => setFrequency(frequency === f.key ? "" : f.key)}
              className={`min-h-10 rounded-[9px] p-1 text-[13px] leading-tight transition-all ${
                frequency === f.key
                  ? "bg-surface font-semibold shadow-[0_1px_2px_rgba(23,24,26,.08)]"
                  : "font-medium text-ink-2"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Funcionalidades */}
      <div className="card flex flex-col gap-3 p-3.5">
        <div>
          <span className="block text-[15px] font-semibold">O que você mais usa?</span>
          <span className="mt-0.5 block text-xs text-muted">Pode marcar mais de um</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {featureList.map((o) => (
            <button
              key={o.key}
              type="button"
              aria-pressed={features.has(o.key)}
              onClick={() => toggleFeature(o.key)}
              className={`h-10 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                features.has(o.key) ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-2"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* O que gosta */}
      <div className="card flex flex-col gap-3 p-3.5">
        <div>
          <span className="block text-[15px] font-semibold">O que você mais gosta?</span>
          <span className="mt-0.5 block text-xs text-muted">Pode marcar mais de um</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {LIKES.map((o) => (
            <button
              key={o.key}
              type="button"
              aria-pressed={likes.has(o.key)}
              onClick={() => toggleLike(o.key)}
              className={`h-10 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                likes.has(o.key) ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-2"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sugestão */}
      <div className="card flex flex-col gap-2 p-3.5">
        <label htmlFor="rv-suggestion" className="text-[15px] font-semibold">
          O que faltou ou poderia melhorar?
        </label>
        <textarea
          id="rv-suggestion"
          name="suggestion"
          rows={4}
          className="input min-h-24 resize-y py-3 leading-[1.45]"
          placeholder="Ex.: queria ver os pedidos do dia por sabor"
          defaultValue={review?.suggestion}
        />
        <span className="text-xs text-muted">Opcional</span>
      </div>

      <p className="text-center text-xs leading-snug text-muted">
        Você pode mudar sua avaliação quando quiser.
        {review && (
          <>
            <br />
            Última atualização: {fmtDate(review.updatedAt)}
          </>
        )}
      </p>

      <BottomBar>
        <Submit className={`btn flex-1 ${score === null ? "bg-on-dark" : ""}`}>Enviar avaliação</Submit>
      </BottomBar>
    </ActionForm>
  );
}
