import { site } from "@/content/site";

export function Brand() {
  return (
    <a className="brand" href="#top" aria-label={`${site.name} — back to top`}>
      <svg className="brand-mark" viewBox="0 0 42 46" aria-hidden="true">
        <path fill="currentColor" fillRule="evenodd" d="M21 0 41 11.5v23L21 46 1 34.5v-23L21 0Zm0 10.2L9.8 16.7v12.6L21 35.8l11.2-6.5V22H20v6.2h5.1L21 30.6l-6.6-3.8v-7.6l6.6-3.8 6.8 3.9 4.4-2.6L21 10.2Z" />
      </svg>
      <span className="brand-type">
        <strong>{site.brand.wordmark}</strong>
        <span>{site.brand.trade}</span>
      </span>
    </a>
  );
}
