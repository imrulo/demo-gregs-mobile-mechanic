import { site } from "@/content/site";

export function CallLink({ variant = "primary" }: { variant?: "primary" | "header" | "display" }) {
  const { phone } = site;
  return (
    <a className={`call-link call-${variant}`} href={`tel:${phone.tel}`} aria-label={`Call ${site.name} at ${phone.display}`}>
      {variant !== "display" && (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="m8 3 2 5-2.5 2a14 14 0 0 0 6.5 6.5l2-2.5 5 2v3c0 1.1-.9 2-2 2C10.2 21 3 13.8 3 5c0-1.1.9-2 2-2h3Z" />
        </svg>
      )}
      <span>{variant === "primary" && "Call "}{phone.display}</span>
    </a>
  );
}
