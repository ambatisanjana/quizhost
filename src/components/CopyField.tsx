"use client";

import { useState } from "react";

export function CopyField({ value, secret }: { value: string; secret?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(!secret);
  return (
    <div className="flex gap-2">
      <input
        readOnly
        className="input font-mono text-xs"
        value={shown ? value : value.replace(/key=.*/, "key=••••••••••••••••")}
        onFocus={(e) => e.currentTarget.select()}
      />
      {secret && (
        <button type="button" className="btn-ghost" onClick={() => setShown((s) => !s)}>
          {shown ? "Hide" : "Show"}
        </button>
      )}
      <button
        type="button"
        className="btn"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
