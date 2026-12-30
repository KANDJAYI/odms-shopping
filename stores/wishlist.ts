import { create } from "zustand";
import { persist } from "zustand/middleware";
import { setWishlisted } from "@/lib/supabase/actions";
import { addToast } from "@/lib/ui-actions";

interface WishlistStore {
  ids: string[];
  setIds: (ids: string[]) => void;
  toggle: (productId: string) => Promise<void>;
}

/** Copie locale des favoris, pour afficher les cœurs sans interroger le serveur. */
export const useWishlistStore = create<WishlistStore>()(
  persist(
    (set, get) => ({
      ids: [],
      setIds: (ids) => set({ ids }),
      toggle: async (productId) => {
        const before = get().ids;
        const wanted = !before.includes(productId);
        const apply = (add: boolean) =>
          set({ ids: add ? [...get().ids.filter((i) => i !== productId), productId] : get().ids.filter((i) => i !== productId) });
        apply(wanted);
        const { error } = await setWishlisted(productId, wanted).catch(() => ({ error: "failed" as const }));
        if (!error) return;
        if (error === "auth") {
          set({ ids: [] });
          addToast({ type: "info", title: "Connectez-vous pour garder vos favoris", href: "/connexion", action: "Se connecter" });
        } else {
          apply(!wanted);
          addToast({ type: "error", title: "Favori non enregistré", message: "Réessayez dans un instant." });
        }
      },
    }),
    { name: "odms-wishlist" }
  )
);
