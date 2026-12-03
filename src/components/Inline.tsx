import { Fragment } from "react";
import { tokenizeInline } from "@/lib/inline";

export function Inline({ text }: { text: string }) {
  return (
    <>
      {tokenizeInline(text).map((t, i) => {
        if (t.kind === "strong") return <strong key={i}>{t.value}</strong>;
        if (t.kind === "em") return <em key={i}>{t.value}</em>;
        if (t.kind === "code") return <code key={i}>{t.value}</code>;
        return <Fragment key={i}>{t.value}</Fragment>;
      })}
    </>
  );
}
