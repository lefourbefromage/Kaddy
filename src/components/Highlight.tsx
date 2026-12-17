import { fold } from "@/lib/normalize";

/** Bold on the part of the name that matches (accent-insensitive). */
export function Highlight({ text, query }: { text: string; query: string }) {
  const i = fold(text).indexOf(fold(query.trim()));
  if (i < 0 || !query.trim()) return <>{text}</>;
  const end = i + query.trim().length;
  return (
    <>
      {text.slice(0, i)}
      <strong>{text.slice(i, end)}</strong>
      {text.slice(end)}
    </>
  );
}
