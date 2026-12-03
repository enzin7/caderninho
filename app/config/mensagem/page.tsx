import { getSettings } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { saveTemplate } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import Submit from "@/components/Submit";
import TemplateEditor from "@/components/TemplateEditor";
import { BackBar, BottomBar } from "@/components/Header";

export const dynamic = "force-dynamic";

export default async function ConfigMensagem() {
  const userId = await requireUser();
  const s = await getSettings(userId);
  return (
    <ActionForm action={saveTemplate} className="flex flex-col gap-3.5">
      <BackBar href="/config" title="Mensagens de cobrança" />
      <TemplateEditor defaultValue={s.template} />
      <BottomBar>
        <Submit className="btn flex-1">Salvar</Submit>
      </BottomBar>
    </ActionForm>
  );
}
