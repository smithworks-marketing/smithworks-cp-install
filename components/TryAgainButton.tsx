import { tryAgainButtonClass, tryAgainClass, type TryAgain } from "@/lib/try-again";

export function TryAgainButton({ tryAgain, admin, onClick }: { tryAgain: TryAgain; admin: boolean; onClick: () => void }) {
  if (!tryAgain.enabled) return null;
  return (
    <p className={tryAgainClass(tryAgain)}>
      <button type="button" className={tryAgainButtonClass(tryAgain, admin) || undefined} onClick={onClick}>{tryAgain.text}</button>
    </p>
  );
}
