"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link2, Check } from "lucide-react";

export function HomeworkLinkButton({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const url = `${window.location.origin}/homework/${id}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-1"
      onClick={handleCopy}
    >
      {copied ? (
        <><Check className="w-3 h-3 text-green-500" /> 복사됨</>
      ) : (
        <><Link2 className="w-3 h-3" /> 제출 링크 복사</>
      )}
    </Button>
  );
}
