import { getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { savePix } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import Submit from "@/components/Submit";
import { BackBar, BottomBar } from "@/components/Header";

export const dynamic = "force-dynamic";

export default async function ConfigPix() {
  const userId = await requireUser();
  const s = await getSettings(userId);
  return (
    <ActionForm action={savePix} className="flex flex-col gap-4">
      <BackBar href="/config" title="Chave PIX" />
      <p className="text-[13px] leading-normal text-muted">
        Vai junto em toda cobrança, com o PIX copia e cola já no valor certo.
      </p>
      <div>
        <label className="label" htmlFor="pix-key">
          Chave PIX
        </label>
        <input
          id="pix-key"
          name="pixKey"
          className="input"
          defaultValue={s.pixKey}
          placeholder="CPF, celular, e-mail ou aleatória"
          autoComplete="off"
        />
      </div>
      <div>
        <label className="label" htmlFor="pix-name">
          Titular
        </label>
        <input
          id="pix-name"
          name="pixName"
          className="input"
          defaultValue={s.pixName}
          placeholder="Como aparece no banco"
        />
      </div>
      <div>
        <label className="label" htmlFor="pix-city">
          Cidade
        </label>
        <input id="pix-city" name="pixCity" className="input" defaultValue={s.pixCity} placeholder="Ex.: Uberlândia" />
      </div>
      <BottomBar>
        <Submit className="btn flex-1">Salvar</Submit>
      </BottomBar>
    </ActionForm>
  );
}
