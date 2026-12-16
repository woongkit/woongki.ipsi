"use client";

import { useRouter } from "next/navigation";
import { ChevronUp, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HomeworkOrderButtons({
  id,
  sortOrder,
  prevId,
  prevSortOrder,
  nextId,
  nextSortOrder,
}: {
  id: string;
  sortOrder: number;
  prevId?: string;
  prevSortOrder?: number;
  nextId?: string;
  nextSortOrder?: number;
}) {
  const router = useRouter();

  const swap = async (targetId: string, targetOrder: number, myOrder: number) => {
    await Promise.all([
      fetch(`/api/admin/homework/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sort_order: targetOrder }),
      }),
      fetch(`/api/admin/homework/${targetId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sort_order: myOrder }),
      }),
    ]);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-0.5">
      <Button
        variant="ghost"
        size="sm"
        className="h-6 w-6 p-0"
        disabled={!prevId}
        onClick={() => prevId !== undefined && prevSortOrder !== undefined && swap(prevId, prevSortOrder, sortOrder)}
      >
        <ChevronUp className="w-4 h-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-6 w-6 p-0"
        disabled={!nextId}
        onClick={() => nextId !== undefined && nextSortOrder !== undefined && swap(nextId, nextSortOrder, sortOrder)}
      >
        <ChevronDown className="w-4 h-4" />
      </Button>
    </div>
  );
}
