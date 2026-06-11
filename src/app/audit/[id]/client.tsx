"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Document, Page, Text, View, StyleSheet, PDFDownloadLink, Font } from '@react-pdf/renderer';
import DOMPurify from 'isomorphic-dompurify';
import { marked } from 'marked';

const pdfStyles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica' },
  header: { fontSize: 24, marginBottom: 20, fontWeight: 'bold' },
  subheader: { fontSize: 18, marginTop: 20, marginBottom: 10, fontWeight: 'bold' },
  text: { fontSize: 12, marginBottom: 10, lineHeight: 1.5, color: '#333' },
  finding: { padding: 10, border: '1pt solid #ccc', marginBottom: 10, borderRadius: 5 },
  findingTitle: { fontSize: 14, fontWeight: 'bold', marginBottom: 5 },
  findingSeverity: { fontSize: 10, padding: 3, backgroundColor: '#eee', marginBottom: 5 },
  code: { fontFamily: 'Courier', fontSize: 10, backgroundColor: '#f4f4f4', padding: 5, marginTop: 5 }
});

const AuditPDF = ({ audit, parsedSummary }: { audit: any, parsedSummary: any }) => (
  <Document>
    <Page size="A4" style={pdfStyles.page}>
      <Text style={pdfStyles.header}>ChainGuard AI Audit Report</Text>
      <Text style={pdfStyles.text}>Contract: {audit.contractName}</Text>
      <Text style={pdfStyles.text}>Score: {audit.score} / 100</Text>
      <Text style={pdfStyles.text}>Date: {new Date(audit.completedAt).toLocaleString()}</Text>

      <Text style={pdfStyles.subheader}>Executive Summary</Text>
      <Text style={pdfStyles.text}>{parsedSummary.executiveSummary || "No summary available."}</Text>

      {audit.agentResults?.filter((ar: any) => ar.agentType !== "ORCHESTRATOR").map((ar: any) => {
        let parsedFindings: any[] = [];
        try {
          if (typeof ar.findings === 'string') {
            parsedFindings = JSON.parse(ar.findings).findings || [];
          } else if (ar.findings && Array.isArray(ar.findings)) {
            parsedFindings = ar.findings;
          } else if (ar.findings && Array.isArray(ar.findings.findings)) {
            parsedFindings = ar.findings.findings;
          }
        } catch(e) {}

        if (parsedFindings.length === 0) return null;

        return (
          <View key={ar.id}>
            <Text style={pdfStyles.subheader}>{ar.agentType.replace("_", " ")}</Text>
            {parsedFindings.map((finding: any, idx: number) => (
              <View key={idx} style={pdfStyles.finding}>
                <Text style={pdfStyles.findingSeverity}>{finding.severity?.toUpperCase() || "INFO"}</Text>
                <Text style={pdfStyles.findingTitle}>{finding.title}</Text>
                <Text style={pdfStyles.text}>{finding.description}</Text>
                {finding.vulnerableCode && <Text style={pdfStyles.code}>{finding.vulnerableCode}</Text>}
              </View>
            ))}
          </View>
        );
      })}
    </Page>
  </Document>
);

export function AuditClient({ initialAudit }: { initialAudit: any }) {
  const [audit, setAudit] = useState(initialAudit);
  const [liveStreamAgents, setLiveStreamAgents] = useState<any[]>([]);

  useEffect(() => {
    if (audit.status === "COMPLETED" || audit.status === "FAILED") {
      return;
    }

    const eventSource = new EventSource(`/api/audit/stream/${audit.id}`);
    
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.auditStatus) {
        setAudit((prev: any) => ({ ...prev, status: data.auditStatus, score: data.score }));
      }
      if (data.agents) {
        setLiveStreamAgents(data.agents);
      }
      if (data.auditStatus === "COMPLETED" || data.auditStatus === "FAILED") {
        eventSource.close();
        // optionally refresh to get full agent results if not sent over SSE
        window.location.reload();
      }
    };

    return () => {
      eventSource.close();
    };
  }, [audit.id, audit.status]);

  if (audit.status === "QUEUED" || audit.status === "RUNNING") {
    return (
      <div className="space-y-8 animate-in fade-in">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Auditing {audit.contractName}...</h1>
          <div className="px-3 py-1 rounded-full bg-blue-500/10 text-blue-500 text-sm font-medium animate-pulse">
            {audit.status}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {["VULNERABILITY_HUNTER", "GAS_OPTIMIZER", "LOGIC_AUDITOR", "COMPLIANCE_CHECKER"].map((agentType) => {
            const agentInfo = liveStreamAgents.find((a) => a.type === agentType);
            const status = agentInfo?.status || "PENDING";
            
            return (
              <div key={agentType} className="p-6 rounded-lg border border-border/50 bg-card flex flex-col items-center justify-center text-center space-y-2">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                  status === "COMPLETED" ? "bg-emerald-500/20 text-emerald-500" :
                  status === "RUNNING" ? "bg-blue-500/20 text-blue-500 animate-spin" :
                  "bg-muted text-muted-foreground"
                }`}>
                  {status === "COMPLETED" ? "✓" : status === "RUNNING" ? "⚙" : "⏳"}
                </div>
                <h3 className="font-semibold text-sm">{agentType.replace("_", " ")}</h3>
                <p className="text-xs text-muted-foreground">{status}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (audit.status === "FAILED") {
    return (
      <div className="space-y-8 animate-in fade-in flex flex-col items-center justify-center py-20 text-center">
        <div className="w-20 h-20 rounded-full bg-destructive/10 text-destructive flex items-center justify-center text-4xl mb-4">
          ⚠️
        </div>
        <h1 className="text-3xl font-bold">Audit Failed</h1>
        <p className="text-muted-foreground max-w-md mx-auto">
          There was an error executing the AI agents. This can happen due to API limits (e.g. Gemini 429 quota) or invalid contract code.
        </p>
        <Button onClick={() => window.location.href = "/dashboard"}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  // Audit Completed View
  const orchestratorResult = audit.agentResults?.find((ar: any) => ar.agentType === "ORCHESTRATOR");
  const parsedSummary = orchestratorResult ? JSON.parse(orchestratorResult.summary || "{}") : {};

  return (
    <div className="space-y-8 animate-in fade-in">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">{audit.contractName}</h1>
          <p className="text-muted-foreground">Audit completed on {new Date(audit.completedAt).toLocaleString()}</p>
        </div>
        <div className="flex flex-col items-end">
          <div className={`text-4xl font-extrabold ${
            audit.score >= 80 ? "text-emerald-500" :
            audit.score >= 50 ? "text-yellow-500" :
            "text-destructive"
          }`}>
            {audit.score} <span className="text-xl text-muted-foreground">/ 100</span>
          </div>
          <PDFDownloadLink 
            document={<AuditPDF audit={audit} parsedSummary={parsedSummary} />} 
            fileName={`ChainGuard_Audit_${audit.contractName}.pdf`}
            className="mt-2"
          >
            {({ loading }) => (
              <Button variant="outline" className="text-xs" disabled={loading}>
                {loading ? "Preparing PDF..." : "Export PDF"}
              </Button>
            )}
          </PDFDownloadLink>
        </div>
      </div>

      <div className="p-6 rounded-lg border border-border/50 bg-card space-y-4">
        <h2 className="text-xl font-semibold">Executive Summary</h2>
        <div 
          className="prose prose-invert max-w-none text-muted-foreground"
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(marked.parse(parsedSummary.executiveSummary || "No summary available.") as string)
          }}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-lg border border-destructive/30 bg-destructive/5 space-y-4">
          <h3 className="font-semibold text-destructive flex items-center">
            <span className="mr-2">🚨</span> Blockers
          </h3>
          <ul className="list-disc list-inside text-sm space-y-2">
            {parsedSummary.blockers?.length ? (
              parsedSummary.blockers.map((b: string, i: number) => <li key={i}>{b}</li>)
            ) : (
              <li className="text-muted-foreground list-none">None found.</li>
            )}
          </ul>
        </div>

        <div className="p-6 rounded-lg border border-yellow-500/30 bg-yellow-500/5 space-y-4">
          <h3 className="font-semibold text-yellow-500 flex items-center">
            <span className="mr-2">⚠️</span> Must Fix
          </h3>
          <ul className="list-disc list-inside text-sm space-y-2">
            {parsedSummary.mustFix?.length ? (
              parsedSummary.mustFix.map((b: string, i: number) => <li key={i}>{b}</li>)
            ) : (
              <li className="text-muted-foreground list-none">None found.</li>
            )}
          </ul>
        </div>

        <div className="p-6 rounded-lg border border-blue-500/30 bg-blue-500/5 space-y-4">
          <h3 className="font-semibold text-blue-500 flex items-center">
            <span className="mr-2">💡</span> Should Fix / Consider
          </h3>
          <ul className="list-disc list-inside text-sm space-y-2">
            {[...(parsedSummary.shouldFix || []), ...(parsedSummary.consider || [])].length ? (
              [...(parsedSummary.shouldFix || []), ...(parsedSummary.consider || [])].map((b: string, i: number) => <li key={i}>{b}</li>)
            ) : (
              <li className="text-muted-foreground list-none">None found.</li>
            )}
          </ul>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-2xl font-bold border-b border-border/50 pb-2">Detailed Findings</h2>
        <div className="space-y-6">
          {audit.agentResults?.filter((ar: any) => ar.agentType !== "ORCHESTRATOR").map((ar: any) => {
            let parsedFindings: any[] = [];
            try {
              if (typeof ar.findings === 'string') {
                const parsed = JSON.parse(ar.findings);
                parsedFindings = parsed.findings || [];
              } else if (ar.findings && Array.isArray(ar.findings)) {
                parsedFindings = ar.findings;
              } else if (ar.findings && Array.isArray(ar.findings.findings)) {
                parsedFindings = ar.findings.findings;
              }
            } catch(e) {}

            if (parsedFindings.length === 0) return null;

            return (
              <div key={ar.id} className="space-y-3">
                <h3 className="text-lg font-semibold border-b border-border/30 pb-1 text-primary">
                  {ar.agentType.replace("_", " ")}
                </h3>
                <div className="grid gap-3">
                  {parsedFindings.map((finding: any, idx: number) => (
                    <details key={idx} className="group p-4 rounded-lg border border-border/50 bg-card cursor-pointer">
                      <summary className="font-medium flex items-center outline-none">
                        <span className={`mr-3 px-2 py-0.5 rounded text-xs ${
                          finding.severity === "critical" ? "bg-destructive/20 text-destructive" :
                          finding.severity === "high" ? "bg-orange-500/20 text-orange-500" :
                          finding.severity === "medium" ? "bg-yellow-500/20 text-yellow-500" :
                          "bg-blue-500/20 text-blue-500"
                        }`}>
                          {finding.severity?.toUpperCase() || "INFO"}
                        </span>
                        {finding.title || "Untitled Finding"}
                        <span className="ml-auto text-xs text-muted-foreground group-open:hidden">
                          View Details ▾
                        </span>
                        <span className="ml-auto text-xs text-muted-foreground hidden group-open:inline">
                          Hide Details ▴
                        </span>
                      </summary>
                      <div className="mt-4 pt-4 border-t border-border/30 space-y-3 text-sm text-muted-foreground cursor-auto">
                        <p><strong>Description:</strong> {finding.description}</p>
                        {finding.vulnerableCode && (
                          <div className="p-3 bg-background border border-border/50 rounded-md font-mono text-xs overflow-x-auto text-foreground">
                            {finding.vulnerableCode}
                          </div>
                        )}
                        <p><strong>Suggestion:</strong> {finding.fixSuggestion}</p>
                        {finding.lineStart && finding.lineEnd && (
                          <p><strong>Lines:</strong> {finding.lineStart} - {finding.lineEnd}</p>
                        )}
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            );
          })}
          {(!audit.agentResults || audit.agentResults.length === 0) && (
            <p className="text-muted-foreground">No detailed findings available.</p>
          )}
        </div>
      </div>

    </div>
  );
}
