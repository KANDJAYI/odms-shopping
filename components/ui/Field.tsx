import { cloneElement, useId, type ReactElement } from "react";
import { cn } from "@/lib/utils";

interface ControlProps { id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }

/** Relie le libellé, le champ et le message d'erreur pour les lecteurs d'écran. */
export default function Field({
  label, error, hint, required, className, children,
}: { label: string; error?: string; hint?: string; required?: boolean; className?: string; children: ReactElement<ControlProps> }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="block font-medium mb-1.5">
        {label}{!required && <span className="font-normal text-text-secondary"> (facultatif)</span>}
      </label>
      {cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={cn("mt-1.5 text-sm", error ? "text-red" : "text-text-secondary")}>{note}</p>}
    </div>
  );
}
