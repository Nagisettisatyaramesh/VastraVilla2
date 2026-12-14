"use client";
import { useEffect, useState } from "react";

let visited = false;

/** A short settle when moving between pages. The first page of a visit is never faded, so it paints at once. */
export default function Template({ children }: { children: React.ReactNode }) {
  const [moved] = useState(visited);
  useEffect(() => {
    visited = true;
  }, []);
  return <div className={moved ? "page-in" : undefined}>{children}</div>;
}
