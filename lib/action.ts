/** Resposta das server actions, mostrada como aviso (toast) na tela. */
export type ActionResult = {
  ok: boolean;
  msg: string;
  /** padrão: "success" se ok, "error" se não */
  kind?: ToastKind;
  /** navegar para cá depois de mostrar o aviso */
  redirectTo?: string;
  /** `name` do campo com erro: o formulário foca e marca em vermelho */
  field?: string;
  /** payload extra (ex.: categoria recém-criada) */
  data?: unknown;
};

export type ToastKind = "success" | "error" | "warning" | "info";

export const success = (msg: string, extra?: Partial<ActionResult>): ActionResult => ({ ok: true, msg, ...extra });
export const fail = (msg: string, field?: string): ActionResult => ({ ok: false, msg, field });

const EVENT = "bf-toast";
export type ToastDetail = { msg: string; kind: ToastKind };

/** Mostra um aviso (só no navegador). */
export function toast(msg: string, kind: ToastKind = "success") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastDetail>(EVENT, { detail: { msg, kind } }));
}
export const toastResult = (r: ActionResult) => toast(r.msg, r.kind ?? (r.ok ? "success" : "error"));
export const TOAST_EVENT = EVENT;

/** Falha de rede / servidor fora do ar ao chamar uma action. */
export const OFFLINE_MSG = "Sem conexão com o servidor. Confira a internet e tente de novo.";
