import { getSettings } from "@/lib/db";
import { saveSettings } from "@/app/actions";
import Submit from "@/components/Submit";
import ActionForm from "@/components/ActionForm";

export const dynamic = "force-dynamic";

export default async function Config() {
  const s = await getSettings();
  return (
    <ActionForm action={saveSettings} className="space-y-4">
      <h1 className="text-2xl font-bold">Configurações</h1>

      <section className="card space-y-3">
        <h2 className="font-bold">PIX</h2>
        <div>
          <label className="label">Chave PIX</label>
          <input
            name="pixKey"
            className="input"
            defaultValue={s.pixKey}
            placeholder="CPF, celular, e-mail ou aleatória"
          />
        </div>
        <div>
          <label className="label">Nome do recebedor</label>
          <input name="pixName" className="input" defaultValue={s.pixName} placeholder="Como aparece no banco" />
        </div>
        <div>
          <label className="label">Cidade</label>
          <input name="pixCity" className="input" defaultValue={s.pixCity} placeholder="Uberlândia" />
        </div>
      </section>

      <section className="card space-y-2">
        <h2 className="font-bold">Mensagem de cobrança</h2>
        <p className="text-xs text-stone-500">
          Variáveis: <code>{"{nome}"}</code> <code>{"{itens}"}</code> <code>{"{total}"}</code> <code>{"{chave}"}</code>{" "}
          <code>{"{pix}"}</code> (vira o aviso “o código vem na próxima mensagem”: o copia e cola, já com o valor, é
          copiado ao tocar em Enviar e vai sozinho numa 2ª mensagem, para o cliente copiar fácil)
        </p>
        <textarea name="template" className="input min-h-64 font-mono text-sm" defaultValue={s.template} />
      </section>

      <Submit className="btn w-full">Salvar</Submit>
    </ActionForm>
  );
}
