"use client";

import { CachedAnalysis } from "@/libs/types";
import { RowComponentProps } from "react-window";

export interface HistoryCardProps {
  data: (CachedAnalysis | null)[];
  onSelect: (id: string, origin: string) => void;
}

export default function HistoryCard({
  data,
  index,
  style,
  ariaAttributes,
  onSelect,
}: RowComponentProps<HistoryCardProps>) {
  const item = data[index];

  if (!item) {
    return (
      <li style={style} {...ariaAttributes}>
        <div className="border rounded-lg shadow-sm p-4 space-y-2 animate-pulse">
          <div className="flex justify-between">
            <div className="h-4 bg-gray-200 rounded w-2/3" />
            <div className="h-3 bg-gray-200 rounded w-14" />
          </div>
          <div className="h-3 bg-gray-200 rounded w-1/4" />
          <div className="h-3 bg-gray-200 rounded w-full" />
        </div>
      </li>
    );
  }

  const date = new Date(item.updated_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <li style={style} {...ariaAttributes}>
      <button
        type="button"
        onClick={() => onSelect(item.id, item.origin)} className="w-full">
          <article className="w-full text-left border rounded-lg shadow-sm p-4 space-y-2 cursor-pointer hover:bg-gray-50 transition-colors"
     >
       <span className="flex items-start justify-between gap-2">
         <span className="font-semibold truncate min-w-0 block">
           {item.companyName}
         </span>
         <span className="text-xs text-gray-400 shrink-0 block">{date}</span>
       </span>
       <span className="block text-xs text-gray-500">
         Searched {item.searchcount} time{item.searchcount !== 1 ? "s" : ""}
       </span>
       <span className="block text-xs text-gray-400 truncate">
         {decodeURIComponent(item.origin)}
       </span>
          </article>
      </button>
    </li>
  );
}
