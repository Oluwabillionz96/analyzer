"use client";

import {
  createContext,
  Dispatch,
  ReactNode,
  SetStateAction,
  SubmitEvent,
  useLayoutEffect,
  useState,
} from "react";
import {
  AnalysisResponse,
  AnalysisStages,
  CachedAnalysis,
  SORTVALUES,
} from "../types";
import { analyzeUrl, fetchHistory, SORT_OPTIONS } from "../utils";
import useIsMobile from "../hooks/use-is-mobile";

const Context = createContext<{
  state: {
    isSidebarOpen: boolean;
    isLoadingHistory: boolean;
    analysis: AnalysisResponse | null;
    error: string | null;
    history: CachedAnalysis[];
    isLoadingFromHistory: boolean;
    totalHistory: number;
    isLoadingAnalysis: boolean;
    stage: AnalysisStages | null;
    selectedSort: { label: string; value: SORTVALUES };
  };
  stateSetters: {
    setIsSidebarOpen: Dispatch<SetStateAction<boolean>>;
    setIsLoadingHistory: Dispatch<SetStateAction<boolean>>;
    setAnalysis: Dispatch<SetStateAction<AnalysisResponse | null>>;
    setError: Dispatch<SetStateAction<string | null>>;
    setHistory: Dispatch<SetStateAction<CachedAnalysis[]>>;
    setIsLoadingFromHistory: Dispatch<SetStateAction<boolean>>;
    setTotalHistory: Dispatch<SetStateAction<number>>;
    setIsLoadingAnalysis: Dispatch<SetStateAction<boolean>>;
    setSelectedSort: Dispatch<
      SetStateAction<{ label: string; value: SORTVALUES }>
    >;
    setStage: Dispatch<SetStateAction<AnalysisStages | null>>
  };
  handleSubmit: (url: string, e?: SubmitEvent<HTMLFormElement>) => Promise<void>;
} | null>(null);

const AppContext = ({ children }: { children: ReactNode }) => {
  const isMobile = useIsMobile();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isLoadingFromHistory, setIsLoadingFromHistory] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<CachedAnalysis[]>([]);
  const [totalHistory, setTotalHistory] = useState(0);
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState(false);
  const [selectedSort, setSelectedSort] = useState<{
    label: string;
    value: SORTVALUES;
  }>(SORT_OPTIONS[0]);
  const [stage, setStage] = useState<AnalysisStages | null>(null);

  useLayoutEffect(() => {
    let isMounted = true;

    if (isMounted) {
      function checkIsMobile() {
        setIsSidebarOpen(isMobile ? false : true);
      }

      checkIsMobile();
    }

    return () => {
      isMounted = false;
    };
  }, [isMobile]);

  async function handleSubmit(
    url: string,
    e?: SubmitEvent<HTMLFormElement>,
  ) {
    e?.preventDefault();
    setIsLoadingAnalysis(true);
    setError(null);
    setAnalysis(null);
    setStage(null);
    try {
      const res = await analyzeUrl(url, setStage);
      setAnalysis(res?.data ?? null);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Something went wrong");
      setAnalysis(null);
    } finally {
      setIsLoadingAnalysis(false);
      void fetchHistory(
        setHistory,
        setTotalHistory,
        setIsLoadingHistory,
        selectedSort.value,
      );
    }
  }
  return (
    <Context.Provider
      value={{
        state: {
          isSidebarOpen,
          isLoadingHistory,
          analysis,
          error,
          history,
          isLoadingFromHistory,
          totalHistory,
          isLoadingAnalysis,
          selectedSort,
          stage,
        },
        stateSetters: {
          setIsSidebarOpen,
          setIsLoadingHistory,
          setAnalysis,
          setError,
          setHistory,
          setIsLoadingFromHistory,
          setTotalHistory,
          setIsLoadingAnalysis,
          setSelectedSort,
          setStage
        },
        handleSubmit,
      }}
    >
      {children}
    </Context.Provider>
  );
};

export { AppContext, Context };
