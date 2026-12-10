import { requireUser } from "@/lib/auth";
import { db, getSettings } from "@/lib/db";
import { BackBar } from "@/components/Header";
import ReviewForm from "@/components/ReviewForm";

export const dynamic = "force-dynamic";

export default async function Avaliacao() {
  const userId = await requireUser();
  const [review, settings] = await Promise.all([
    db.review.findUnique({
      where: { userId },
      select: { score: true, frequency: true, features: true, likes: true, suggestion: true, updatedAt: true },
    }),
    getSettings(userId),
  ]);

  return (
    <div className="flex flex-col gap-3.5">
      <BackBar href="/config" title="Avaliar o app" />
      <p className="text-[13px] leading-normal text-muted">
        Leva 1 minuto. Sua resposta me ajuda a decidir o que melhorar primeiro.
      </p>
      <ReviewForm review={review} shippingEnabled={settings.shippingEnabled} />
    </div>
  );
}
