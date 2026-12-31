"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleAlert, Copy, Inbox as InboxIcon, Mail, MailOpen, MessageCircle, MessageSquareText, PackageSearch, Shapes, ShoppingBag, Sparkles, Trash2, Truck, Undo2, X, type LucideIcon } from "lucide-react";
import Notice, { type NoticeData } from "@/components/admin/Notice";
import { BUTTON, FIELD, Glow, GREEN, MUTED, QUIET, SearchBox, SURFACE, Tile } from "@/components/admin/dashboard/ui";
import { ago, showPhone } from "@/lib/admin/customers";
import { clock, startOfDay } from "@/lib/admin/dashboard";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { adminDeleteMessage, adminMarkMessageRead } from "@/lib/supabase/actions";
import { cn, formatPrice, getClientWhatsAppUrl } from "@/lib/utils";
import type { ContactMessage, OrderStatus } from "@/types";
import { Avatar } from "../clients/parts";
import { TINT, when } from "../commandes/shared";

export interface KnownCustomer { key: string; name: string; phone: string; city: string; kept: number; spent: number; last?: { id: string; number: string; status: OrderStatus } }
type Topic = "article" | "order" | "return" | "other";
type View = "all" | "unread" | "article" | "order" | "return";

const TOPICS: Record<Topic, { icon: LucideIcon; tint: string }> = {
  article: { icon: ShoppingBag, tint: "bg-[#3987e5]/22 text-[#9cc6fb]" },
  order: { icon: Truck, tint: "bg-[#ff9b70]/18 text-[#ffc0a3]" },
  return: { icon: Undo2, tint: "bg-[#ff6b6b]/18 text-[#ffb0b0]" },
  other: { icon: Shapes, tint: "bg-[#a78bfa]/20 text-[#cdbdff]" },
};
/** Les sujets du formulaire de contact. */
const topicOf = (subject?: string): Topic => ({ "Un article": "article", "Ma commande": "order", "Une livraison": "order", "Un retour": "return" } as Record<string, Topic>)[subject ?? ""] ?? "other";
const REPLIES: { label: string; for: Topic[]; text: string }[] = [
  { label: "Je vérifie", for: ["article", "order", "return", "other"], text: "Merci pour votre message. Nous vérifions et nous revenons vers vous très vite." },
  { label: "Demander l'article", for: ["article"], text: "Merci pour votre intérêt. Pouvez-vous nous donner le nom de l'article, la taille et la couleur souhaitées ?" },
  { label: "Demander le numéro", for: ["order", "return"], text: "Pouvez-vous nous donner votre numéro de commande ? Il commence par ODMS. Nous regardons tout de suite." },
  { label: "Livraison", for: ["article", "order"], text: "Nous livrons partout au Gabon. Dites-nous votre ville et votre quartier, et nous vous donnons le délai." },
  { label: "Retour", for: ["return"], text: "Nous sommes désolés que l'article ne convienne pas. Envoyez-nous une photo et la raison du retour, et nous cherchons une solution avec vous." },
  { label: "Remercier", for: ["other"], text: "Merci beaucoup pour votre message, il nous fait plaisir. À bientôt sur Odm's Shopping !" },
];
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Un numéro gabonais écrit dans le message : 062 57 37 48, +241 62 57 37 48… */
const phoneIn = (text: string) => text.match(/(?<!\d)(?:(?:\+|00)?241[ .-]?)?0?[67]\d(?:[ .-]?\d{2}){3}(?!\d)/)?.[0] ?? "";

export default function Inbox({ messages, failed, known, orders, now }: { messages: ContactMessage[]; failed: boolean; known: Record<string, KnownCustomer>; orders: Record<string, string>; now: number }) {
  const [view, setView] = useState<View>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [busy, start] = useTransition();

  const list = useMemo(() => messages.map((m) => ({ ...m, is_read: marks[m.id] ?? m.is_read, topic: topicOf(m.subject) })), [messages, marks]);
  const unread = list.filter((m) => !m.is_read), of = (topic: Topic) => list.filter((m) => m.topic === topic);
  const words = plain(search).split(/\s+/).filter(Boolean);
  const shown = list.filter((m) => (view === "all" || (view === "unread" ? !m.is_read || m.id === openId : m.topic === view)) && words.every((w) => plain(`${m.name} ${m.email ?? ""} ${m.subject ?? ""} ${m.message}`).includes(w)));
  const open = list.find((m) => m.id === openId);
  const oldest = unread.at(-1);

  const tile = (key: View) => ({ active: view === key && !search.trim(), onClick: () => { setView(view === key ? "all" : key); setSearch(""); setOpenId(null); } });
  const mark = (id: string, read: boolean) => {
    setMarks((all) => ({ ...all, [id]: read }));
    start(async () => {
      const { error } = await adminMarkMessageRead(id, read).catch((): { error?: string } => ({ error: "connexion impossible, réessayez." }));
      if (error) { setMarks((all) => ({ ...all, [id]: !read })); setNotice({ text: `Non enregistré : ${error}`, error: true }); }
    });
  };
  const show = (m: ContactMessage) => { setOpenId(m.id); setNotice(null); if (!m.is_read) mark(m.id, true); };
  const remove = (m: ContactMessage) => {
    if (!window.confirm(`Supprimer définitivement le message de ${m.name} ?`)) return;
    start(async () => {
      const { error } = await adminDeleteMessage(m.id).catch((): { error?: string } => ({ error: "connexion impossible, réessayez." }));
      if (!error) setOpenId(null);
      setNotice(error ? { text: `Non supprimé : ${error}`, error: true } : { text: `Message de ${m.name} supprimé` });
    });
  };
  const count = (topic: Topic) => { const n = of(topic).filter((m) => !m.is_read).length; return n ? `${n} à lire` : "Tout est lu"; };

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5">
        <h1 className="text-xl font-extrabold tracking-tight text-white">Messages</h1>
        <p className={cn("mt-0.5 text-xs", MUTED)}>{failed ? "Lecture impossible." : unread.length ? `${plural(unread.length, "message")} à lire.` : list.length ? "Vous avez tout lu." : "Les messages de la page Contact arrivent ici."}</p>
      </header>
      {failed && <p role="alert" className="mb-3 flex items-center gap-2.5 rounded-xl border border-[#ff6b6b]/45 bg-[#3b1d25] px-3.5 py-3 text-xs text-white"><CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" />Les messages n&apos;ont pas pu être lus. Rechargez la page.</p>}

      <div className={cn("grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:gap-3.5", open ? "hidden @3xl:grid" : "grid")}>
        <Tile label="À lire" value={String(unread.length)} icon={unread.length ? Mail : MailOpen} tint="bg-white/18 text-white" className={unread.length ? "border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340]" : undefined} note={oldest ? `Le plus ancien : ${ago(Date.parse(oldest.created_at), now)}` : "Rien n'attend"} {...tile("unread")} />
        <Tile label="Articles" value={String(of("article").length)} icon={ShoppingBag} tint={TOPICS.article.tint} note={count("article")} {...tile("article")} />
        <Tile label="Commandes et livraisons" value={String(of("order").length)} icon={Truck} tint={TOPICS.order.tint} note={count("order")} {...tile("order")} />
        <Tile label="Retours" value={String(of("return").length)} icon={Undo2} tint={TOPICS.return.tint} note={count("return")} {...tile("return")} />
      </div>

      <div className="mt-2.5 grid items-start gap-2.5 @3xl:grid-cols-[minmax(17rem,.8fr)_minmax(0,1.4fr)] @6xl:mt-3.5 @6xl:gap-3.5">
        <section aria-label="Liste des messages" className={cn("overflow-hidden", SURFACE, open && "hidden @3xl:block")}>
          <div className="space-y-2.5 border-b border-white/[.07] p-3">
            <SearchBox label="Rechercher un message" placeholder="Nom, email ou mot du message" value={search} onChange={setSearch} />
            {(view !== "all" || search.trim()) && <div className="flex items-center justify-between gap-2 text-xs"><p role="status" className={MUTED}>{plural(shown.length, "message")}</p><button type="button" onClick={() => { setView("all"); setSearch(""); }} className="inline-flex items-center gap-1 font-semibold text-[#8ab8f5] hover:underline"><X size={13} aria-hidden />Tout afficher</button></div>}
          </div>
          {shown.length === 0 ? (
            <div className="grid justify-items-center gap-1.5 px-4 py-14 text-center"><span className={cn("mb-1 grid size-11 place-items-center rounded-xl bg-white/7", MUTED)}><InboxIcon size={20} aria-hidden /></span><p className="text-sm font-semibold text-white">Aucun message ici</p><p className={cn("text-xs", MUTED)}>{list.length ? "Essayez « Tout afficher »." : "Ils arrivent depuis la page Contact du site."}</p></div>
          ) : (
            <ul className="divide-y divide-white/[.06] @3xl:max-h-[calc(100dvh-20rem)] @3xl:min-h-96 @3xl:overflow-y-auto [scrollbar-width:thin]">
              {shown.map((m) => {
                const { icon: Icon, tint } = TOPICS[m.topic], at = Date.parse(m.created_at);
                return (
                  <li key={m.id}><button type="button" onClick={() => show(m)} aria-current={m.id === openId || undefined} className={cn("relative flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-white/[.05] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green-light", m.id === openId && "bg-[#3987e5]/14 shadow-[inset_3px_0_0_#3987e5]")}>
                    <span className="relative"><Avatar customer={{ key: m.email ?? m.name, name: m.name, active: true }} className="size-10 text-[13px]" /><span className={cn("absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-[#0e172a]")}><span className={cn("grid size-4.5 place-items-center rounded-full", tint)}><Icon size={10} aria-hidden /></span></span></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2"><span className={cn("truncate text-[13px] text-white", m.is_read ? "font-medium" : "font-bold")}>{m.name}{!m.is_read && <span className="sr-only">, à lire</span>}</span><span className={cn("shrink-0 text-[11px]", m.is_read ? MUTED : "font-semibold text-[#6ff0a8]")}>{startOfDay(at) === startOfDay(now) ? clock(at) : ago(at, now)}</span></span>
                      <span className="mt-0.5 block truncate text-[11px] font-semibold text-[#c3cee0]">{m.subject ?? "Sans sujet"}</span>
                      <span className={cn("mt-0.5 line-clamp-2 text-xs leading-relaxed", m.is_read ? MUTED : "text-[#dfe6f2]")}>{m.message}</span>
                    </span>
                    {!m.is_read && <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-[#3ddc84] shadow-[0_0_10px_#3ddc84]" />}
                  </button></li>
                );
              })}
            </ul>
          )}
        </section>

        {open ? <Conversation key={open.id} message={open} customer={known[open.email?.trim().toLowerCase() ?? ""]} orders={orders} now={now} busy={busy} onBack={() => setOpenId(null)} onUnread={() => { mark(open.id, false); setOpenId(null); }} onDelete={() => remove(open)} />
          : list.length > 0 && (
            <div className={cn("relative hidden min-h-112 overflow-hidden @3xl:grid @3xl:place-content-center @3xl:justify-items-center", SURFACE)}>
              <span aria-hidden className="absolute left-1/2 top-1/2 size-72 -translate-1/2 rounded-full bg-[#3987e5]/16 blur-3xl" />
              <div aria-hidden className="relative mb-7 h-28 w-52">
                <span className="absolute left-0 top-6 h-16 w-32 -rotate-6 rounded-2xl rounded-bl-sm bg-linear-to-br from-[#2a6fc4] to-[#174a8f] p-3.5 shadow-xl shadow-black/40"><span className="block h-2 w-20 rounded-full bg-white/60" /><span className="mt-2 block h-2 w-12 rounded-full bg-white/35" /></span>
                <span className="absolute right-0 top-0 h-16 w-30 rotate-6 rounded-2xl rounded-br-sm bg-linear-to-br from-[#22c55e] to-[#157a3c] p-3.5 shadow-xl shadow-black/40"><span className="block h-2 w-16 rounded-full bg-white/70" /><span className="mt-2 block h-2 w-20 rounded-full bg-white/40" /></span>
                <Sparkles size={22} className="absolute bottom-0 right-8 text-[#ffc94d]" />
              </div>
              <p className="relative text-base font-bold text-white">{unread.length ? `${plural(unread.length, "client")} vous ${unread.length > 1 ? "attendent" : "attend"}` : "Tout est lu, bravo"}</p>
              <p className={cn("relative mt-1 text-xs", MUTED)}>Choisissez un message pour le lire et répondre.</p>
              {oldest && <button type="button" onClick={() => show(oldest)} className={cn(BUTTON, GREEN, "relative mt-5 h-10 px-4")}>Commencer par le plus ancien<ArrowRight size={15} aria-hidden /></button>}
            </div>
          )}
      </div>
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
}

function Conversation({ message: m, customer, orders, now, busy, onBack, onUnread, onDelete }: { message: ContactMessage & { topic: Topic }; customer?: KnownCustomer; orders: Record<string, string>; now: number; busy: boolean; onBack: () => void; onUnread: () => void; onDelete: () => void }) {
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const { icon: Icon, tint } = TOPICS[m.topic], written = phoneIn(m.message), phone = written || customer?.phone || "";
  const cited = [...new Set(`${m.subject ?? ""} ${m.message}`.toUpperCase().match(/ODMS-\d{4}-\d{4,6}/g) ?? [])].filter((n) => orders[n]);
  const body = `Bonjour ${m.name},\n\n${text.trim()}\n\nOdm's Shopping\n+241 62 57 37 48`, subject = `Re: ${m.subject ?? "Votre message"}`;
  const ready = text.trim().length > 0, email = m.email?.trim();
  const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email ?? "")}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const send = cn(BUTTON, "h-11 flex-1 basis-40 text-[13px]", !ready && "pointer-events-none opacity-45");
  const link = { "aria-disabled": !ready || undefined, tabIndex: ready ? undefined : -1 };

  return (
    <article aria-label={`Message de ${m.name}`} className={cn("overflow-hidden", SURFACE)}>
      <header className="relative overflow-hidden border-b border-white/[.07] bg-linear-to-r from-[#1a2a4c] to-[#111b31] p-4">
        <span aria-hidden className="absolute -right-12 -top-20 size-52 rounded-full bg-[#3987e5]/25 blur-3xl" />
        <button type="button" onClick={onBack} className="relative -ml-1 mb-3 inline-flex h-9 items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-[#c3cee0] hover:text-white @3xl:hidden"><ArrowLeft size={16} aria-hidden />Tous les messages</button>
        <div className="relative flex items-center gap-3.5">
          <Avatar customer={{ key: m.email ?? m.name, name: m.name, active: true }} className="size-13 text-base" />
          <div className="min-w-0 flex-1"><h2 className="truncate text-base font-extrabold text-white">{m.name}</h2><p className="truncate text-xs text-[#c3cee0]">{m.email ?? "Sans email"}</p></div>
          <div className="flex shrink-0 gap-1.5">
            <button type="button" disabled={busy} onClick={onUnread} aria-label="Marquer à lire" title="Marquer à lire" className={cn(BUTTON, QUIET, "size-9 px-0")}><Mail size={15} aria-hidden /></button>
            <button type="button" disabled={busy} onClick={onDelete} aria-label="Supprimer le message" title="Supprimer le message" className={cn(BUTTON, QUIET, "size-9 px-0 text-[#ff9d9d]")}><Trash2 size={15} aria-hidden /></button>
          </div>
        </div>
      </header>

      <div className="space-y-5 p-4">
        <div>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2"><span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold", tint)}><Icon size={13} aria-hidden />{m.subject ?? "Sans sujet"}</span><span className={cn("text-[11px]", MUTED)}>{when(Date.parse(m.created_at), now)}</span></div>
          <p className="whitespace-pre-wrap wrap-anywhere rounded-2xl rounded-tl-sm border border-white/8 bg-[#1b2946] px-4 py-3.5 text-sm leading-relaxed text-white">{m.message}</p>
        </div>

        {(customer || cited.length > 0) && (
          <div className="rounded-xl border border-white/8 bg-white/[.035] p-3.5">
            <p className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-white"><PackageSearch size={15} aria-hidden className="text-[#5ff0a0]" />{customer ? "Cet email est celui d'un client" : "Commande citée dans le message"}</p>
            {customer && <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs @lg:grid-cols-4">
              {[["Client", customer.name], ["Ville", customer.city || "Inconnue"], ["Achats", plural(customer.kept, "commande")], ["Déjà livré", formatPrice(customer.spent)]].map(([k, v]) => <div key={k} className="min-w-0"><dt className={cn("text-[11px]", MUTED)}>{k}</dt><dd className="mt-0.5 truncate font-bold text-white">{v}</dd></div>)}
            </dl>}
            <div className="mt-3 flex flex-wrap gap-2">
              {cited.map((n) => <Link key={n} href={`/admin/commandes/${orders[n]}`} className={cn(BUTTON, QUIET, "h-8")}>{n}<ArrowRight size={13} aria-hidden /></Link>)}
              {customer?.last && !cited.includes(customer.last.number) && <Link href={`/admin/commandes/${customer.last.id}`} className={cn(BUTTON, QUIET, "h-8")}>Dernière commande<span className={cn("rounded-full px-2 py-0.5 text-[10px]", TINT[customer.last.status])}>{ORDER_STATUS_LABELS[customer.last.status]}</span></Link>}
              {customer && <Link href={`/admin/clients/${customer.key}`} className={cn(BUTTON, QUIET, "h-8")}>Sa fiche<ArrowRight size={13} aria-hidden /></Link>}
            </div>
          </div>
        )}

        <section aria-label="Répondre" className="rounded-2xl border border-[#3ddc84]/25 bg-linear-to-b from-[#12352a]/70 to-[#0e1c2a] p-3.5">
          <h3 className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-white"><MessageSquareText size={16} aria-hidden className="text-[#5ff0a0]" />Votre réponse</h3>
          <div className="mb-2.5 flex flex-wrap gap-1.5">{REPLIES.filter((r) => r.for.includes(m.topic)).map((r) => <button key={r.label} type="button" onClick={() => setText(r.text)} aria-pressed={text === r.text} className="h-8 rounded-full border border-white/12 bg-white/6 px-3 text-[11px] font-semibold text-[#dfe6f2] transition-colors hover:bg-white/14 aria-pressed:border-[#3ddc84] aria-pressed:bg-[#3ddc84]/16 aria-pressed:text-white">{r.label}</button>)}</div>
          <label><span className="sr-only">Texte de la réponse</span><textarea value={text} onChange={(e) => { setText(e.target.value); setCopied(false); }} rows={4} placeholder="Choisissez une phrase ci-dessus, ou écrivez ici. « Bonjour » et votre signature s'ajoutent tout seuls." className={cn(FIELD, "resize-y py-2.5 leading-relaxed")} /></label>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {phone && <a {...link} href={getClientWhatsAppUrl(phone, body)} target="_blank" rel="noopener noreferrer" className={cn(send, "bg-[#25D366] text-[#06210f] hover:brightness-110")}><MessageCircle size={17} aria-hidden />WhatsApp</a>}
            {email && <><a {...link} href={gmail} target="_blank" rel="noopener noreferrer" className={cn(send, "bg-white text-ink hover:bg-[#dfe6f2] pointer-coarse:hidden")}><Mail size={16} aria-hidden />Gmail</a>
              <a {...link} href={mailto} className={cn(send, "hidden bg-white text-ink pointer-coarse:inline-flex")}><Mail size={16} aria-hidden />Email</a></>}
            <button type="button" disabled={!ready} onClick={() => navigator.clipboard.writeText(body).then(() => setCopied(true), () => setCopied(false))} className={cn(BUTTON, QUIET, "h-11 px-3.5")}><Copy size={15} aria-hidden />{copied ? "Copié" : "Copier"}</button>
          </div>
          {phone && <p className={cn("mt-2.5 text-[11px]", MUTED)}>WhatsApp : {showPhone(phone)}, {written ? "écrit dans son message" : "le numéro de sa commande ou de son compte"}.</p>}
        </section>
      </div>
    </article>
  );
}
