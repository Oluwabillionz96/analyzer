"use client";

import HistoryCard, { HistoryCardProps } from "./history-card";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchHistory,
  getAnalysisById,
  loadHistory,
  SORT_OPTIONS,
} from "@/libs/utils";
import useAppContext from "@/libs/hooks/use-app-context";
import { ChevronDown } from "lucide-react";
import useIsMobile from "@/libs/hooks/use-is-mobile";
import { toShareHost } from "@/libs/url";
import { useInfiniteLoader } from "react-window-infinite-loader";
import { List } from "react-window";

const HISTORY_PAGE_SIZE = 20;
const HISTORY_ROW_HEIGHT = 120;

function HistorySkeleton() {
  return (
    <div className="h-full overflow-y-auto space-y-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="border rounded-lg shadow-sm p-4 space-y-2 animate-pulse"
        >
          <div className="flex justify-between">
            <div className="h-4 bg-gray-200 rounded w-2/3" />
            <div className="h-3 bg-gray-200 rounded w-14" />
          </div>
          <div className="h-3 bg-gray-200 rounded w-1/4" />
          <div className="h-3 bg-gray-200 rounded w-full" />
        </div>
      ))}
    </div>
  );
}

export default function HistorySection({ isOpen }: { isOpen: boolean }) {
  const {
    state: { isLoadingHistory: loading, history, totalHistory, selectedSort },
    stateSetters: {
      setHistory,
      setIsLoadingHistory,
      setIsLoadingFromHistory,
      setAnalysis,
      setError,
      setTotalHistory,
      setStage,
      setShareUrl,
      setSelectedSort,
      setIsSidebarOpen,
    },
  } = useAppContext();

  const rowCount = Math.max(totalHistory, history.length);

  const isHistoryLoaded = useCallback(
    (index: number) => history[index] !== undefined,
    [history],
  );

  const rowKey = useCallback(
    (index: number, { data }: HistoryCardProps) =>
      data[index]?.id ?? `skeleton-${index}`,
    [],
  );

  const requestIdRef = useRef(0);
  const sortRef = useRef(selectedSort.value);
  const historyLengthRef = useRef(history.length);
  const loadingMorePromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    historyLengthRef.current = history.length;
  }, [history.length]);

  const loadMoreHistory = useCallback(async (): Promise<void> => {
    if (loading || history.length === 0 || history.length >= totalHistory) {
      return;
    }

    if (loadingMorePromiseRef.current) {
      return loadingMorePromiseRef.current;
    }

    const loadedCount = history.length;
    const sort = selectedSort.value;
    const nextPage = Math.floor(loadedCount / HISTORY_PAGE_SIZE) + 1;
    const requestId = requestIdRef.current + 1;

    requestIdRef.current = requestId;

    const request = (async () => {
      try {
        const data = await loadHistory(nextPage, sort, HISTORY_PAGE_SIZE);

        if (
          requestId !== requestIdRef.current ||
          sort !== sortRef.current ||
          historyLengthRef.current !== loadedCount
        ) {
          return;
        }

        const nextItems = data.data ?? [];

        setHistory((prev) => {
          const existingIds = new Set(prev.map((item) => item.id));
          return [
            ...prev,
            ...nextItems.filter((item) => !existingIds.has(item.id)),
          ];
        });
        setTotalHistory(data.total);
      } catch (error) {
        console.warn("Failed to load more history:", error);
      } finally {
        if (requestId === requestIdRef.current) {
          loadingMorePromiseRef.current = null;
        }
      }
    })();

    loadingMorePromiseRef.current = request;
    return request;
  }, [
    history.length,
    loading,
    selectedSort.value,
    setHistory,
    setTotalHistory,
    totalHistory,
  ]);

  const onHistoryRender = useInfiniteLoader({
    isRowLoaded: isHistoryLoaded,
    loadMoreRows: loadMoreHistory,
    rowCount,
  });

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const isMobile = useIsMobile();

  const fetchAndSaveData = useCallback(
    async (id: string, origin: string) => {
      try {
        setIsLoadingFromHistory(true);
        setAnalysis(null);
        const response = await getAnalysisById(id, setStage);
        if (!response?.success) {
          throw new Error(response?.error);
        }
        setAnalysis(response?.data ?? null);
        setShareUrl(toShareHost(origin));

        setError(null);
      } catch (error) {
        setError(error instanceof Error ? error.message : String(error));
        setAnalysis(null);
      } finally {
        setIsLoadingFromHistory(false);
      }
    },
    [
      setAnalysis,
      setError,
      setIsLoadingFromHistory,
      setShareUrl,
      setStage,
    ],
  );

  const handleSelection = useCallback(
    async (id: string, origin: string) => {
      if (isMobile) {
        setIsSidebarOpen(false);
      }

      await fetchAndSaveData(id, origin);

      setHistory((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, searchcount: item.searchcount + 1 }
            : item,
        ),
      );
    },
    [fetchAndSaveData, isMobile, setHistory, setIsSidebarOpen],
  );

  const rowProps = useMemo<HistoryCardProps>(
    () => ({ data: history, onSelect: handleSelection }),
    [handleSelection, history],
  );

  useEffect(() => {
    requestIdRef.current += 1;
    loadingMorePromiseRef.current = null;
    sortRef.current = selectedSort.value;
    setHistory([]);
    setTotalHistory(0);
    void fetchHistory(
      setHistory,
      setTotalHistory,
      setIsLoadingHistory,
      selectedSort.value,
    );
  }, [selectedSort.value, setHistory, setIsLoadingHistory, setTotalHistory]);

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/30 z-30 md:hidden" />}
      <div
        className={
          "fixed right-0 top-0 flex h-screen flex-col overflow-hidden p-4 pb-24 md:pb-6 transition-transform duration-300 z-40 w-80 md:w-80 bg-white md:border-l " +
          (isOpen
            ? "translate-x-0 shadow-2xl md:shadow-none"
            : "translate-x-full")
        }
      >
        <div className="shrink-0 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">People also searched:</h2>
          </div>

          <div className="relative">
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-full flex items-center justify-between px-3 py-2 text-sm border border-[#C6C6CD] rounded-lg hover:bg-gray-50 transition-colors"
            >
              <span className="text-accent">{selectedSort.label}</span>
              <ChevronDown
                size={16}
                className={`text-accent-light transition-transform ${isDropdownOpen ? "rotate-180" : ""}`}
              />
            </button>
            {isDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#C6C6CD] rounded-lg shadow-lg z-50 overflow-hidden">
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => {
                      setSelectedSort(option);
                      setIsDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 transition-colors ${
                      selectedSort.value === option.value
                        ? "bg-gray-100 text-accent font-medium"
                        : "text-accent"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 pt-4">
          {loading && history.length === 0 ? (
            <HistorySkeleton />
          ) : !loading && history.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p>No past analyses yet</p>
              <p className="text-sm">Your analyzed URLs will appear here</p>
            </div>
          ) : (
            <List
              className="h-full"
              defaultHeight={600}
              style={{ height: "100%" }}
              onRowsRendered={onHistoryRender}
              rowComponent={HistoryCard}
              rowCount={rowCount}
              rowHeight={HISTORY_ROW_HEIGHT}
              rowProps={rowProps}
              rowKey={rowKey}
            />
          )}
        </div>
      </div>
    </>
  );
}
