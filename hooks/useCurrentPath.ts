import { usePathname } from "next/navigation";

/** Vercel régénère l'accueil sous le nom « /index » : sans cette correction, le menu diffère entre serveur et navigateur. */
export function useCurrentPath(): string {
  const pathname = usePathname();
  return pathname === "/index" ? "/" : pathname;
}
