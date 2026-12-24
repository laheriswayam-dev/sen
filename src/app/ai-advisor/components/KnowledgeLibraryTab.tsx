"use client";

import * as React from "react";
import {
  Library,
  Search,
  BookOpen,
  Filter,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  FileText,
  ChevronRight,
  ShieldCheck,
  ChevronDown,
  Layers,
  Archive,
  ExternalLink,
  Info,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface KnowledgeLibraryTabProps {
  catalogDocs: any[];
  onSearch: (query: string, includeSuperseded?: boolean) => Promise<void>;
  searchResults: any[] | null;
  isSearching: boolean;
  searchError: string | null;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onClearSearch: () => void;
}

export function KnowledgeLibraryTab({
  catalogDocs,
  onSearch,
  searchResults,
  isSearching,
  searchError,
  searchQuery,
  setSearchQuery,
  onClearSearch,
}: KnowledgeLibraryTabProps) {
  const [includeSuperseded, setIncludeSuperseded] = React.useState<boolean>(false);
  const [selectedDocId, setSelectedDocId] = React.useState<string | null>(null);
  const [docChunks, setDocChunks] = React.useState<any[] | null>(null);
  const [isLoadingChunks, setIsLoadingChunks] = React.useState<boolean>(false);

  // Genuine catalog documents loaded from API
  const docs = catalogDocs;

  // Filter out SUPERSEDED by default unless toggle is active
  const displayedDocs = React.useMemo(() => {
    if (includeSuperseded) return docs;
    return docs.filter((d) => d.sourceStatus !== "SUPERSEDED");
  }, [docs, includeSuperseded]);

  // Inspect chunks for selected document
  const handleInspectDoc = async (docId: string) => {
    if (selectedDocId === docId) {
      setSelectedDocId(null);
      setDocChunks(null);
      return;
    }

    setSelectedDocId(docId);
    setIsLoadingChunks(true);

    try {
      // Query knowledge endpoint specifically for this document ID
      const res = await fetch(`/api/ai/knowledge?docId=${encodeURIComponent(docId)}&includeSuperseded=true`);
      const data = await res.json();
      if (data.success && Array.isArray(data.chunks)) {
        setDocChunks(data.chunks);
      } else {
        // Fallback search with document ID
        const searchRes = await fetch(`/api/ai/knowledge?q=${encodeURIComponent(docId)}&includeSuperseded=true`);
        const searchData = await searchRes.json();
        setDocChunks(searchData.retrieval?.chunks?.map((c: any) => c.chunk) || []);
      }
    } catch {
      setDocChunks([]);
    } finally {
      setIsLoadingChunks(false);
    }
  };

  const quickChips = [
    "23CS501",
    "23CS502",
    "Grade FF Backlog",
    "Remedial mentoring",
    "ATKT Promotion",
  ];

  return (
    <div className="space-y-6">
      {/* Header Description & Disclaimers */}
      <div className="p-4 sm:p-5 rounded-[18px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-[16px] font-bold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
            <Library className="w-5 h-5 text-[#255446] dark:text-emerald-400" />
            Academic Knowledge Intelligence &amp; RAG Library
          </h3>
          <p className="text-[12.5px] text-[#59645E] dark:text-[#95A59C] max-w-3xl">
            Deterministic lexical retrieval engine that grounds Gemma 4&apos;s academic responses in course syllabi, ATKT examination rules, and faculty support guides without hallucinations or paid vector embedding dependencies.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="forest" className="font-mono text-[11px] py-1 px-3">
            Deterministic RAG Engine
          </Badge>
        </div>
      </div>

      {/* Statutory Disclaimers */}
      <div className="p-3.5 rounded-[14px] border border-amber-500/25 bg-amber-500/10 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 text-[12px] flex items-start gap-2.5">
        <Info className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Academic Document Authority Boundary:</strong> All documents indexed below are synthetic demonstration syllabi (labeled <code>SIMULATED_DEMO</code>). They illustrate how real MIT ADT University curricula and ordinances will be retrieved when formally ingested. By default, superseded archives are excluded to prevent outdated regulations from influencing current advisories.
        </div>
      </div>

      {/* Lexical Search Card */}
      <Card variant="porcelain" className="p-4 sm:p-5 space-y-4">
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="text-[12px] font-bold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              Search Indexed Knowledge Chunks
            </label>
            {/* Superseded Filter Toggle */}
            <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#59645E] dark:text-[#95A59C]">
              <input
                type="checkbox"
                checked={includeSuperseded}
                onChange={(e) => {
                  setIncludeSuperseded(e.target.checked);
                  if (searchQuery.trim()) {
                    onSearch(searchQuery, e.target.checked);
                  }
                }}
                className="rounded border-[rgba(20,32,27,0.2)] text-[#255446] focus:ring-[#255446]"
              />
              <span>Include Superseded Historical Archives</span>
            </label>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onSearch(searchQuery, includeSuperseded);
                }}
                placeholder="Query course codes, ATKT rules, grading scales, prerequisites (e.g., 23CS501, Backlog, Grade FF)..."
                className="w-full pl-9 pr-3 py-2 rounded-[12px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white dark:bg-[#121E1A] text-[13px] text-[#16201B] dark:text-[#E9EFEA] focus:outline-none focus:ring-2 focus:ring-[#255446]/30 dark:focus:ring-emerald-500/30 font-medium"
              />
              <Search className="w-4 h-4 text-[#59645E] dark:text-[#95A59C] absolute left-3 top-2.5" />
            </div>

            <Button
              variant="primary"
              onClick={() => onSearch(searchQuery, includeSuperseded)}
              disabled={isSearching || !searchQuery.trim()}
              className="shrink-0 text-[12.5px]"
            >
              {isSearching ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> Searching...
                </>
              ) : (
                <>Search Library</>
              )}
            </Button>

            {searchResults !== null && (
              <Button
                variant="outline"
                onClick={onClearSearch}
                className="shrink-0 text-[12.5px]"
              >
                Clear
              </Button>
            )}
          </div>

          {/* Quick Query Suggestion Chips */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-[#59645E] dark:text-[#95A59C]">Demonstration queries:</span>
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setSearchQuery(chip);
                  onSearch(chip, includeSuperseded);
                }}
                className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[rgba(20,32,27,0.05)] dark:bg-white/[0.05] hover:bg-[#255446]/10 hover:text-[#255446] dark:hover:text-emerald-300 transition-colors border border-transparent hover:border-[#255446]/20"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Search Error Message */}
        {searchError && (
          <div className="p-3 rounded-[12px] bg-rose-500/10 border border-rose-500/20 text-rose-800 dark:text-rose-200 text-[12px] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            {searchError}
          </div>
        )}

        {/* Search Results Display */}
        {searchResults !== null && (
          <div className="space-y-3 pt-3 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                Search Results ({searchResults.length} {searchResults.length === 1 ? "match" : "matches"})
              </span>
              <span className="text-[11px] text-[#59645E] dark:text-[#95A59C]">
                Ranked by deterministic lexical score
              </span>
            </div>

            {searchResults.length === 0 ? (
              <div className="p-6 text-center rounded-[12px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-dashed border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                <p className="text-[13px] font-medium text-[#16201B] dark:text-[#E9EFEA]">
                  No relevant academic documents found matching your query.
                </p>
                <p className="text-[11.5px] text-[#59645E] dark:text-[#95A59C] mt-1">
                  Out-of-domain queries trigger immediate short-circuiting with zero API calls and zero neuron consumption.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {searchResults.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-[12px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                          {item.chunk?.documentTitle || "Academic Document"}
                        </span>
                        <span className="text-[#59645E] dark:text-[#95A59C]">
                          · {item.chunk?.sectionHeading || "Section"}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#255446]/10 text-[#255446] dark:text-emerald-400">
                        Score: {typeof item.score === "number" ? item.score.toFixed(1) : item.score}
                      </span>
                    </div>

                    <p className="text-[12px] text-[#2C3831] dark:text-[#D5E0D8] leading-relaxed whitespace-pre-line">
                      {item.chunk?.content}
                    </p>

                    <div className="flex items-center justify-between text-[10px] text-[#59645E] dark:text-[#95A59C] pt-1 border-t border-[rgba(20,32,27,0.04)] dark:border-white/[0.04]">
                      <span className="text-amber-700 dark:text-amber-400 font-medium">
                        {item.chunk?.disclaimer || "ILLUSTRATIVE DEMONSTRATION DOCUMENT — NOT AN OFFICIAL MIT-ADT UNIVERSITY POLICY"}
                      </span>
                      <span className="font-mono">{item.chunk?.documentId}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Academic Knowledge Catalog Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h4 className="text-[14px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
              Institutional Document Catalog
            </h4>
            <Badge variant="outline" className="text-[10px] font-mono">
              {displayedDocs.length} Active Catalog{displayedDocs.length !== 1 ? "s" : ""}
            </Badge>
          </div>
          <span className="text-[11px] text-[#59645E] dark:text-[#95A59C]">
            {includeSuperseded ? "Showing all documents including archives" : "Superseded archives hidden by default"}
          </span>
        </div>

        {displayedDocs.length === 0 ? (
          <div className="p-8 text-center rounded-[16px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white/50 dark:bg-[#121E1A]/50 space-y-2">
            <Library className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
            <h5 className="font-semibold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA]">
              No Verified Knowledge Documents Indexed
            </h5>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
              No verified academic knowledge sources currently indexed. Genuine curriculum syllabi and assessment guidelines will appear here once ingested.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {displayedDocs.map((doc: any, index: number) => {
              const docId = doc.id || doc.documentId || `doc-${index}`;
              const docTitle = doc.title || doc.documentTitle || "Academic Document";
              const docHash = doc.sha256Hash || doc.contentHash || "";
              const isSelected = selectedDocId === docId;
              return (
                <div
                  key={docId}
                  className={`p-4 rounded-[16px] border flex flex-col justify-between space-y-3 transition-all ${
                    doc.sourceStatus === "SUPERSEDED"
                      ? "border-zinc-300 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/30 opacity-75"
                      : "border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-white dark:bg-[#121E1A] shadow-sm hover:border-[#255446]/30"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA] leading-snug">
                        {docTitle}
                      </span>
                      <span
                        className={`text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                          doc.sourceStatus === "SIMULATED_DEMO"
                            ? "bg-blue-500/15 text-blue-800 dark:text-blue-300"
                            : doc.sourceStatus === "SUPERSEDED"
                            ? "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400"
                            : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                        }`}
                      >
                        {doc.sourceStatus}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#59645E] dark:text-[#95A59C]">
                      <span className="font-mono font-semibold">{docId}</span>
                      <span>·</span>
                      <span>{doc.department}</span>
                      <span>·</span>
                      <span className="font-mono">{doc.academicYear || doc.effectiveDate || "AY2024-25"}</span>
                    </div>

                    <div className="pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-between text-[11px]">
                      <div className="text-[#59645E] dark:text-[#95A59C]">
                        <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">{doc.chunkCount} Chunks</span> ·{" "}
                        <span>{doc.characterCount || doc.rawContent?.length || 0} Characters</span>
                      </div>
                      <div className="font-mono text-[9.5px] text-zinc-500">
                        SHA: {docHash ? docHash.slice(0, 10) + "..." : "Simulated"}
                      </div>
                    </div>

                    <div className="text-[10px] text-amber-700 dark:text-amber-400 font-medium">
                      {doc.disclaimer}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleInspectDoc(docId)}
                      className="w-full text-[11.5px] h-7 gap-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{isSelected ? "Hide Indexed Chunks" : "Inspect Indexed Chunks"}</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Chunk Inspector Panel */}
      {selectedDocId && (
        <Card variant="porcelain" className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-[14px] font-bold flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#255446] dark:text-emerald-400" />
                Indexed Chunks for Document: <span className="font-mono">{selectedDocId}</span>
              </CardTitle>
              <CardDescription className="text-[11.5px]">
                These exact discrete chunks are retrieved and injected into the Gemma 4 prompt context during advisory formulation.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedDocId(null);
                setDocChunks(null);
              }}
              className="h-7 text-[11px]"
            >
              Close
            </Button>
          </div>

          {isLoadingChunks ? (
            <div className="p-8 text-center text-[12.5px] text-[#59645E] dark:text-[#95A59C] flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#255446]" />
              <span>Loading chunks...</span>
            </div>
          ) : docChunks && docChunks.length > 0 ? (
            <div className="space-y-2.5 pt-2">
              {docChunks.map((c: any, i: number) => (
                <div
                  key={i}
                  className="p-3.5 rounded-[12px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#16201B] dark:text-[#E9EFEA]">
                      Chunk {i + 1}: {c.sectionHeading || "General Section"}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      ID: {c.id || `chunk-${i + 1}`} · {c.characterCount || c.content?.length || 0} chars
                    </span>
                  </div>
                  <p className="text-[12px] text-[#2C3831] dark:text-[#D5E0D8] leading-relaxed whitespace-pre-line font-normal">
                    {c.content}
                  </p>
                  <div className="text-[10px] text-amber-700 dark:text-amber-400 font-medium pt-1">
                    {c.disclaimer || "SIMULATED_DEMO — Not an official MIT-ADT university policy"}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 text-center text-[12px] text-[#59645E]">
              No chunks retrieved for this document.
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
