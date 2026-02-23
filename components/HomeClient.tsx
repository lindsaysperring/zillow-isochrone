"use client";

import { useState } from "react";
import SearchForm, { type FormValues } from "@/components/SearchForm";
import ResultsView from "@/components/ResultsView";
import type { SearchResult } from "@/lib/types";

export default function HomeClient() {
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedValues, setSavedValues] = useState<FormValues | null>(null);

  const handleResults = (data: SearchResult) => {
    setError(null);
    setResult(data);
  };

  const handleError = (message: string) => {
    setResult(null);
    setError(message);
  };

  const handleBack = () => {
    setResult(null);
    setError(null);
    // savedValues intentionally kept so the form repopulates
  };

  if (result) {
    return <ResultsView result={result} onBack={handleBack} />;
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4">
      <div className="w-full max-w-xl space-y-4">
        <SearchForm
          onResults={handleResults}
          onError={handleError}
          onSearch={setSavedValues}
          initialValues={savedValues ?? undefined}
        />

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
            <span className="font-semibold">Error: </span>
            {error}
          </div>
        )}
      </div>
    </main>
  );
}
