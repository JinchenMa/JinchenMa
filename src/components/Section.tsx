import type { ReactNode } from "react";

export function Section({ id, index, title, children }: { id: string; index: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="section" aria-labelledby={`${id}-title`}>
      <div className="section-rail">
        <span className="section-index" aria-hidden="true">{index}</span>
        <h2 id={`${id}-title`} className="section-title">{title}</h2>
      </div>
      <div className="section-body">{children}</div>
    </section>
  );
}
