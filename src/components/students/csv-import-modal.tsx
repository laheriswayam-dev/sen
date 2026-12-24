"use client";

import * as React from "react";
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CsvImportModal({ isOpen, onClose, onSuccess }: CsvImportModalProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [csvContent, setCsvContent] = React.useState<string>("");
  const [step, setStep] = React.useState<"upload" | "preview" | "success">("upload");
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const [previewResult, setPreviewResult] = React.useState<{
    totalRowsCount: number;
    validRowsCount: number;
    errorRowsCount: number;
    rowErrors: Array<{ rowNumber: number; studentId?: string; errors: string[] }>;
    sampleValidRows: any[];
    validatedRows: any[];
  } | null>(null);

  const [importSummary, setImportSummary] = React.useState<{
    insertedCount: number;
    message: string;
  } | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        resetState();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (!selected.name.endsWith(".csv") && selected.type !== "text/csv") {
      setErrorMsg("Please select a valid .csv file.");
      return;
    }

    setFile(selected);
    const reader = new FileReader();
    reader.onload = (event) => {
      setCsvContent((event.target?.result as string) || "");
    };
    reader.readAsText(selected);
  };

  const handleValidatePreview = async () => {
    if (!csvContent) {
      setErrorMsg("Please choose a CSV file first.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", csvData: csvContent }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Failed to validate CSV file.");
        return;
      }

      setPreviewResult(data);
      setStep("preview");
    } catch (err: any) {
      setErrorMsg(err.message || "Network error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmCommit = async () => {
    if (!previewResult || previewResult.validatedRows.length === 0) {
      setErrorMsg("No valid rows available to import.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "commit", rows: previewResult.validatedRows }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Import operation failed.");
        return;
      }

      setImportSummary({
        insertedCount: data.insertedCount || previewResult.validatedRows.length,
        message: data.message || "Import completed successfully.",
      });
      setStep("success");
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || "Network error occurred during import.");
    } finally {
      setLoading(false);
    }
  };

  const resetState = () => {
    setFile(null);
    setCsvContent("");
    setStep("upload");
    setPreviewResult(null);
    setImportSummary(null);
    setErrorMsg(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18181B]/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) handleClose();
      }}
    >
      <div className="bg-[#FBFCFA] dark:bg-[#172621] rounded-[22px] shadow-2xl border border-[rgba(20,32,27,0.12)] dark:border-white/[0.08] max-w-2xl w-full max-h-[90vh] overflow-y-auto flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F8FA]/60 dark:bg-[#121E1A]/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-[12px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#15241F] dark:text-emerald-300">
              <FileSpreadsheet className="w-5 h-5 text-[#255446] dark:text-emerald-400" />
            </div>
            <div>
              <h3 id="csv-modal-title" className="text-base font-semibold text-[#16201B] dark:text-[#E9EFEA]">Student CSV Bulk Import</h3>
              <p className="text-xs text-[#59645E] dark:text-[#95A59C]">
                Safe two-stage validation and ingestion engine with duplicate detection
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-[10px] text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#EDEDF0] dark:hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446] transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: UPLOAD */}
          {step === "upload" && (
            <div className="space-y-4">
              {/* Template Download Banner */}
              <div className="p-4 bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[15px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-[#16201B] dark:text-[#E9EFEA]">Download Standard CSV Template</p>
                  <p className="text-[#59645E] dark:text-[#95A59C] mt-0.5">
                    Includes required fields: studentId, firstName, lastName, email, department, cohort, semester.
                  </p>
                </div>
                <a
                  href="/api/students/template"
                  download="edu_insight_students_template.csv"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FBFCFA] dark:bg-[#1E312B] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] rounded-[10px] text-[#16201B] dark:text-[#E9EFEA] font-semibold hover:bg-[#F3F5F1] dark:hover:bg-[#255446]/40 transition-colors flex-shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[#255446] dark:text-emerald-400" />
                  Download CSV
                </a>
              </div>

              {/* Upload Box */}
              <div className="border-2 border-dashed border-[rgba(20,32,27,0.15)] dark:border-white/[0.15] hover:border-[#255446] dark:hover:border-emerald-400 rounded-[18px] p-8 text-center transition-colors bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
                <Upload className="w-10 h-10 text-[#59645E] dark:text-[#95A59C] mx-auto mb-3" />
                <label className="block text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] cursor-pointer">
                  <span>Click to select file</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">UTF-8 encoded CSV files up to 500 rows (Max 5 MB)</p>

                {file && (
                  <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 bg-[#FBFCFA] dark:bg-[#1E312B] rounded-lg border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] text-xs font-medium text-[#16201B] dark:text-[#E9EFEA] shadow-sm">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{file.name}</span>
                    <span className="text-[#59645E] dark:text-[#95A59C] font-mono">({Math.round(file.size / 1024)} KB)</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleValidatePreview}
                  disabled={!file || loading}
                  className="gap-1.5"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Validating Rows...
                    </>
                  ) : (
                    <>
                      Validate & Preview
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: PREVIEW */}
          {step === "preview" && previewResult && (
            <div className="space-y-4">
              {/* Summary Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-[#F3F5F1] dark:bg-[#121E1A] rounded-[15px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                  <span className="text-[10px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase block">Total Rows</span>
                  <span className="text-xl font-bold text-[#16201B] dark:text-[#E9EFEA]">{previewResult.totalRowsCount}</span>
                </div>
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-[15px] border border-emerald-200 dark:border-emerald-800/50">
                  <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 uppercase block">Valid & Ready</span>
                  <span className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{previewResult.validRowsCount}</span>
                </div>
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-[15px] border border-rose-200 dark:border-rose-800/50">
                  <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300 uppercase block">Invalid / Errors</span>
                  <span className="text-xl font-bold text-rose-700 dark:text-rose-300">{previewResult.errorRowsCount}</span>
                </div>
              </div>

              {/* Row Errors Table */}
              {previewResult.rowErrors.length > 0 && (
                <div className="border border-rose-200 dark:border-rose-800/50 rounded-lg bg-rose-50/50 dark:bg-rose-950/30 p-3 space-y-2 max-h-48 overflow-y-auto">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span>Row Validation & Duplicate Errors ({previewResult.rowErrors.length})</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    {previewResult.rowErrors.map((err, idx) => (
                      <div key={idx} className="bg-[#FBFCFA] dark:bg-[#1E312B] p-2 rounded border border-rose-100 dark:border-rose-900/50 text-[#16201B] dark:text-[#E9EFEA]">
                        <span className="font-bold text-rose-700 dark:text-rose-300">Row {err.rowNumber}:</span>{" "}
                        {err.studentId && <span className="font-mono text-[#59645E] dark:text-[#95A59C]">[{err.studentId}] </span>}
                        {err.errors.join("; ")}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sample Valid Rows Preview */}
              {previewResult.sampleValidRows.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-[#16201B] dark:text-[#E9EFEA] uppercase tracking-wider mb-2">
                    Sample Validated Records ({previewResult.sampleValidRows.length} of {previewResult.validRowsCount})
                  </h4>
                  <div className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-lg overflow-x-auto max-h-48">
                    <table className="min-w-full text-[11px] text-left">
                      <thead className="bg-[#F3F5F1] dark:bg-[#121E1A] text-[#59645E] dark:text-[#95A59C] uppercase font-semibold">
                        <tr>
                          <th className="p-2">ID</th>
                          <th className="p-2">Name</th>
                          <th className="p-2">Department</th>
                          <th className="p-2 text-center">GPA</th>
                          <th className="p-2 text-center">Attendance</th>
                          <th className="p-2 text-center">Calculated Risk</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[rgba(20,32,27,0.06)] dark:divide-white/[0.06]">
                        {previewResult.sampleValidRows.map((row, i) => (
                          <tr key={i} className="hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B]/60 font-medium">
                            <td className="p-2 font-mono text-[#16201B] dark:text-[#E9EFEA]">{row.studentId}</td>
                            <td className="p-2 text-[#16201B] dark:text-[#E9EFEA]">{row.firstName} {row.lastName}</td>
                            <td className="p-2 text-[#59645E] dark:text-[#95A59C]">{row.department}</td>
                            <td className="p-2 text-center text-[#16201B] dark:text-[#E9EFEA]">
                              {typeof row.currentGpa === "number" ? row.currentGpa.toFixed(2) : "—"}
                            </td>
                            <td className="p-2 text-center text-[#16201B] dark:text-[#E9EFEA]">
                              {typeof row.attendanceRate === "number" ? `${row.attendanceRate}%` : "—"}
                            </td>
                            <td className="p-2 text-center">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  row.currentRiskLevel === "CRITICAL"
                                    ? "bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300"
                                    : row.currentRiskLevel === "MODERATE"
                                    ? "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300"
                                    : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
                                }`}
                              >
                                {row.currentRiskLevel} ({row.currentRiskScore})
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                <Button variant="outline" size="sm" onClick={() => setStep("upload")} disabled={loading}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleConfirmCommit}
                  disabled={previewResult.validRowsCount === 0 || loading}
                  className="gap-1.5"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Importing Records...
                    </>
                  ) : (
                    <>
                      Confirm & Import ({previewResult.validRowsCount} Rows)
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: SUCCESS */}
          {step === "success" && importSummary && (
            <div className="text-center py-8 space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#16201B] dark:text-[#E9EFEA]">Import Complete!</h3>
                <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1 max-w-sm mx-auto">{importSummary.message}</p>
              </div>
              <div className="pt-4">
                <Button variant="primary" size="sm" onClick={handleClose}>
                  Return to Student Directory
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
