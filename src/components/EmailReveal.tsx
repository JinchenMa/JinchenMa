"use client";

import { useEffect, useRef, useState } from "react";

export function EmailReveal({ user, domain }: { user: string; domain: string }) {
  const [shown, setShown] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);

  // The button that had focus is replaced by the link, so hand focus to the link.
  useEffect(() => {
    if (shown) link.current?.focus();
  }, [shown]);

  if (!shown) {
    return (
      <button type="button" className="link-button" onClick={() => setShown(true)}>
        Show email address
      </button>
    );
  }
  const address = `${user}@${domain}`;
  return <a ref={link} href={`mailto:${address}`}>{address}</a>;
}
