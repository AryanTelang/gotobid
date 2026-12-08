import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutModal } from './components/AboutModal';
import { AuditHistory } from './components/AuditHistory';
import { BidRadar } from './components/BidRadar';
import { ComplianceAudit } from './components/ComplianceAudit';
import { ImpactMetricsView } from './components/ImpactMetricsView';
import { OemEmailModal } from './components/OemEmailModal';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { PreBidQueryModal } from './components/PreBidQueryModal';
import { SidebarVault } from './components/SidebarVault';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { TopBar } from './components/TopBar';
import { UploadModal } from './components/UploadModal';
import type {
  AuditHistoryEntry,
  BidSummary,
  ComplianceAuditReport,
  ComplianceCheckItem,
  DeclarationType,
  NavView,
  OemContact,
  OemEmailDraft,
  PreBidQueryDraft,
  SimulatorParams,
  VaultData,
} from './types/tender';
import {
  analyzeTenderBid,
  analyzeUploadedTenderPdf,
  clearAuditHistoryApi,
  compileBidPackBlob,
  deleteAuditHistoryItem,
  fetchAuditHistory,
  fetchDeclarationPreviewBlob,
  fetchMatchedBids,
  fetchOemContacts,
  fetchVaultData,
  fetchVaultDocumentBlob,
  generateOemEmailApi,
  generatePreBidQueryApi,
  removeOemContact,
  saveOemContact,
} from './utils/api';

const DEFAULT_SIMULATOR: SimulatorParams = {
  simulated_turnover: 3.5,
  simulate_missing_bis: false,
  simulate_expired_dsc: false,
  simulate_missing_maf: false,
  simulate_cc_instead_of_crac: false,
};

/**
 * Root TenderGuard AI application workspace coordinating Live Bid Radar,
 * unified Compliance Audits + Auto-Fix Bid Pack Compiler, About metrics,
 * MSME Vault drawer, and declaration/query/email modals.
 */
export default function App() {
  const [vault, setVault] = useState<VaultData | null>(null);
  const [bids, setBids] = useState<BidSummary[]>([]);
  const [activeView, setActiveView] = useState<NavView>('radar');
  const [auditHistory, setAuditHistory] = useState<AuditHistoryEntry[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [oemContacts, setOemContacts] = useState<OemContact[]>([]);

  const [activeBidId, setActiveBidId] = useState<string | null>(null);
  const [auditingBidId, setAuditingBidId] = useState<string | null>(null);
  const [report, setReport] = useState<ComplianceAuditReport | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);

  const [simulator, setSimulator] = useState<SimulatorParams>(DEFAULT_SIMULATOR);
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);

  // Auto-Fix Engine selections
  const [includeAffidavit, setIncludeAffidavit] = useState(true);
  const [includeMsmeExemption, setIncludeMsmeExemption] = useState(true);
  const [isCompiling, setIsCompiling] = useState(false);

  // Modals
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [oemEmailDraft, setOemEmailDraft] = useState<OemEmailDraft | null>(null);
  const [preBidQueryDraft, setPreBidQueryDraft] = useState<PreBidQueryDraft | null>(null);
  const [isDraftingPreBid, setIsDraftingPreBid] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    blobUrl: string | null;
    filename: string;
    isLoading: boolean;
  }>({
    isOpen: false,
    title: '',
    subtitle: '',
    blobUrl: null,
    filename: 'document.pdf',
    isLoading: false,
  });

  // Toast notifications
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const uploadedFileRef = useRef<File | null>(null);

  /** Displays a transient toast notification and auto-dismisses after 4.5 seconds. */
  const showToast = useCallback(
    (tone: ToastMessage['tone'], title: string, description?: string) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), tone, title, description });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4500);
    },
    [],
  );

  /** Refreshes the in-memory session audit history list from the backend. */
  const refreshAuditHistory = useCallback(async () => {
    try {
      const entries = await fetchAuditHistory();
      setAuditHistory(entries);
      if (entries.length > 0) {
        setActiveHistoryId(entries[0].history_id);
      }
    } catch {
      // Non-fatal; keep existing history state
    }
  }, []);

  /** Executes a compliance audit for the selected GeM bid ID under the active simulator parameters. */
  const runBidAudit = useCallback(
    async (bidId: string, simParams: SimulatorParams) => {
      setActiveBidId(bidId);
      setAuditingBidId(bidId);
      setIsAuditing(true);
      setAuditError(null);
      uploadedFileRef.current = null;

      try {
        const result = await analyzeTenderBid(bidId, simParams);
        setReport(result);
        await refreshAuditHistory();
      } catch (err) {
        setAuditError(
          err instanceof Error ? err.message : 'Unable to complete compliance audit.',
        );
      } finally {
        setIsAuditing(false);
        setAuditingBidId(null);
      }
    },
    [refreshAuditHistory],
  );

  // Initial load: fetch vault, 3 matched bids, OEM contacts, and audit history
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [vaultResp, bidsResp, contactsResp, historyResp] = await Promise.all([
          fetchVaultData(),
          fetchMatchedBids(),
          fetchOemContacts(),
          fetchAuditHistory(),
        ]);
        if (cancelled) return;
        setVault(vaultResp);
        setBids(bidsResp);
        setOemContacts(contactsResp);
        setAuditHistory(historyResp);

        const initialSim: SimulatorParams = {
          ...DEFAULT_SIMULATOR,
          simulated_turnover: vaultResp.turnover_cr,
        };
        setSimulator(initialSim);

        if (bidsResp.length > 0) {
          await runBidAudit(bidsResp[0].id, initialSim);
        }
      } catch (err) {
        if (!cancelled) {
          showToast(
            'error',
            'Failed to load tender data',
            err instanceof Error ? err.message : 'Please refresh the page.',
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [runBidAudit, showToast]);

  // Live re-run audit whenever simulator parameters change
  const simDebounceRef = useRef<number | null>(null);
  /** Debounces Judges Mode simulator changes and re-evaluates the active tender live. */
  const handleSimulatorChange = useCallback(
    (nextSim: SimulatorParams) => {
      setSimulator(nextSim);

      if (simDebounceRef.current) {
        window.clearTimeout(simDebounceRef.current);
      }
      simDebounceRef.current = window.setTimeout(async () => {
        if (uploadedFileRef.current) {
          setIsAuditing(true);
          try {
            const updated = await analyzeUploadedTenderPdf(
              uploadedFileRef.current,
              nextSim,
            );
            setReport(updated);
            await refreshAuditHistory();
          } catch (err) {
            setAuditError(
              err instanceof Error ? err.message : 'Could not re-audit uploaded PDF.',
            );
          } finally {
            setIsAuditing(false);
          }
        } else if (activeBidId) {
          await runBidAudit(activeBidId, nextSim);
        }
      }, 160);
    },
    [activeBidId, runBidAudit, refreshAuditHistory],
  );

  /** Resets all Judges Mode simulator controls back to verified MSME Vault defaults. */
  const handleResetSimulator = useCallback(() => {
    const base: SimulatorParams = {
      ...DEFAULT_SIMULATOR,
      simulated_turnover: vault?.turnover_cr ?? 3.5,
    };
    handleSimulatorChange(base);
    showToast('info', 'Simulator reset', 'Restored default MSME Vault parameters (₹3.5 Cr).');
  }, [vault, handleSimulatorChange, showToast]);

  /** Switches to the Audits workspace and runs a live compliance audit for the clicked radar bid. */
  const handleAuditFromRadar = useCallback(
    async (bidId: string) => {
      setActiveView('audits');
      await runBidAudit(bidId, simulator);
    },
    [runBidAudit, simulator],
  );

  /** Persists a new OEM partner contact in server RAM and re-evaluates the active tender. */
  const handleSaveOemContact = useCallback(
    async (input: { company_name: string; email: string; specialty: string }) => {
      const { contact, contacts } = await saveOemContact(input);
      setOemContacts(contacts);
      showToast(
        'success',
        'OEM Contact Saved',
        `${contact.company_name} (${contact.email}) added to MSME Vault.`,
      );

      if (uploadedFileRef.current) {
        const updated = await analyzeUploadedTenderPdf(uploadedFileRef.current, simulator);
        setReport(updated);
        await refreshAuditHistory();
      } else if (activeBidId) {
        await runBidAudit(activeBidId, simulator);
      }
    },
    [activeBidId, simulator, runBidAudit, refreshAuditHistory, showToast],
  );

  const handleDeleteOemContact = useCallback(
    async (contactId: string) => {
      try {
        const remaining = await removeOemContact(contactId);
        setOemContacts(remaining);
        showToast('info', 'OEM Contact Removed', 'Updated Vault OEM directory.');

        if (uploadedFileRef.current) {
          const updated = await analyzeUploadedTenderPdf(uploadedFileRef.current, simulator);
          setReport(updated);
          await refreshAuditHistory();
        } else if (activeBidId) {
          await runBidAudit(activeBidId, simulator);
        }
      } catch (err) {
        showToast(
          'error',
          'Could not remove contact',
          err instanceof Error ? err.message : 'Please try again.',
        );
      }
    },
    [activeBidId, simulator, runBidAudit, refreshAuditHistory, showToast],
  );

  const handleSelectHistoryEntry = useCallback((entry: AuditHistoryEntry) => {
    setActiveHistoryId(entry.history_id);
    setActiveBidId(entry.report.bid_id);
    setSimulator(entry.simulator);
    setReport(entry.report);
    setAuditError(null);
    setActiveView('audits');
  }, []);

  const handleDeleteHistoryEntry = useCallback(
    async (historyId: string) => {
      try {
        const remaining = await deleteAuditHistoryItem(historyId);
        setAuditHistory(remaining);
        if (activeHistoryId === historyId) {
          setActiveHistoryId(null);
        }
      } catch {
        showToast('error', 'Failed to delete entry', 'Could not update audit history.');
      }
    },
    [activeHistoryId, showToast],
  );

  const handleClearHistory = useCallback(async () => {
    try {
      const remaining = await clearAuditHistoryApi();
      setAuditHistory(remaining);
      setActiveHistoryId(null);
      showToast('info', 'Audit History Cleared', 'All past in-memory audit snapshots removed.');
    } catch {
      showToast('error', 'Failed to clear history', 'Please try again.');
    }
  }, [showToast]);

  const handleScanBids = async () => {
    setIsScanning(true);
    try {
      const refreshed = await fetchMatchedBids();
      await new Promise((r) => window.setTimeout(r, 400));
      setBids(refreshed);
      showToast(
        'success',
        'GeM Bid Radar Updated',
        `${refreshed.length} verified Solar & Electrical tenders match NIC 27101.`,
      );
    } catch {
      showToast('error', 'Scan failed', 'Could not reach the GeM tender feed.');
    } finally {
      setIsScanning(false);
    }
  };

  /** Generates a Pre-Bid Meeting clarification letter locally in RAM for a flagged compliance clause. */
  const handleDraftPreBidQuery = useCallback(
    async (item: ComplianceCheckItem) => {
      if (!report) return;
      setIsDraftingPreBid(true);
      setPreBidQueryDraft(null);
      try {
        const draft = await generatePreBidQueryApi({
          bid_id: report.bid_id,
          tender_title: report.tender_title,
          clause_title: item.title,
          required_value: item.required_value || item.reason,
          current_vault_value:
            item.current_vault_value ||
            `Verified MSME standing (${vault?.company_name ?? 'Suryodaya Solar & Electricals Pvt. Ltd.'})`,
          citation: `Page ${item.citation.page} — ${item.citation.quote.slice(0, 120)}`,
        });
        setPreBidQueryDraft(draft);
      } catch (err) {
        showToast(
          'error',
          'Could not draft Pre-Bid Query',
          err instanceof Error ? err.message : 'Please try again.',
        );
      } finally {
        setIsDraftingPreBid(false);
      }
    },
    [report, vault, showToast],
  );

  /** Requests an auto-matched OEM MAF email draft for the active tender and opens the email modal. */
  const handleDraftOemEmail = useCallback(async () => {
    if (!report) return;
    try {
      const draft = await generateOemEmailApi({
        bid_id: report.bid_id,
        tender_title: report.tender_title,
        deadline_days: report.deadline_days || 7,
      });
      setOemEmailDraft(draft);
    } catch (err) {
      showToast(
        'error',
        'Could not draft OEM email',
        err instanceof Error ? err.message : 'Please try again.',
      );
    }
  }, [report, showToast]);

  const closePdfPreview = () => {
    setPdfPreview((prev) => {
      if (prev.blobUrl) {
        URL.revokeObjectURL(prev.blobUrl);
      }
      return {
        isOpen: false,
        title: '',
        subtitle: '',
        blobUrl: null,
        filename: 'document.pdf',
        isLoading: false,
      };
    });
  };

  /** Streams a single-page compliance declaration PDF preview from server RAM into the preview modal. */
  const handlePreviewDeclaration = async (docType: DeclarationType) => {
    if (!report) return;
    const title =
      docType === 'affidavit'
        ? 'Non-Blacklisting Affidavit (Draft)'
        : 'MSME EMD Exemption Declaration (Draft)';
    const filename =
      docType === 'affidavit'
        ? 'Non_Blacklisting_Affidavit.pdf'
        : 'MSME_EMD_Exemption_Declaration.pdf';

    setPdfPreview({
      isOpen: true,
      title,
      subtitle: `${report.bid_id} · Generated in RAM with MSME Vault letterhead`,
      blobUrl: null,
      filename,
      isLoading: true,
    });

    try {
      const blob = await fetchDeclarationPreviewBlob(
        report.bid_id,
        report.tender_title,
        docType,
      );
      const url = URL.createObjectURL(blob);
      setPdfPreview((prev) => ({ ...prev, blobUrl: url, isLoading: false }));
    } catch (err) {
      closePdfPreview();
      showToast(
        'error',
        'Preview failed',
        err instanceof Error ? err.message : 'Unable to render declaration PDF.',
      );
    }
  };

  /** Opens an allowlisted MSME Vault certificate PDF inside the in-memory preview modal. */
  const handleInspectVaultDoc = async (filename: string, label: string) => {
    setPdfPreview({
      isOpen: true,
      title: label,
      subtitle: `${filename} · Verified MSME Vault Certificate (RAM)`,
      blobUrl: null,
      filename,
      isLoading: true,
    });

    try {
      const blob = await fetchVaultDocumentBlob(filename);
      const url = URL.createObjectURL(blob);
      setPdfPreview((prev) => ({ ...prev, blobUrl: url, isLoading: false }));
    } catch (err) {
      closePdfPreview();
      showToast(
        'error',
        'Vault document error',
        err instanceof Error ? err.message : 'Unable to open vault certificate.',
      );
    }
  };

  /** Audits a user-uploaded Tender PDF strictly in server RAM and opens the resulting scorecard. */
  const handleUploadCustomTender = async (file: File) => {
    setIsUploading(true);
    setAuditError(null);
    try {
      const customReport = await analyzeUploadedTenderPdf(file, simulator);
      uploadedFileRef.current = file;
      setActiveBidId(customReport.bid_id);
      setReport(customReport);
      setIsUploadOpen(false);
      setActiveView('audits');
      await refreshAuditHistory();
      showToast(
        'success',
        'Custom Tender PDF Audited',
        `Extracted ${customReport.results.length} compliance clauses in RAM from ${file.name}.`,
      );
    } finally {
      setIsUploading(false);
    }
  };

  /** Compiles and triggers download of an uncached per-tender `Bid_Pack_<bid_id>.pdf` from server RAM. */
  const handleCompileBidPack = async () => {
    const targetBidId = report?.bid_id ?? activeBidId;
    if (!targetBidId) return;
    setIsCompiling(true);
    try {
      const { blob } = await compileBidPackBlob({
        bid_id: targetBidId,
        tender_title: report?.tender_title ?? '',
        buyer: report?.buyer ?? '',
        include_affidavit: includeAffidavit,
        include_msme_exemption: includeMsmeExemption,
      });

      const downloadFilename = `Bid_Pack_${targetBidId.replaceAll('/', '-')}.pdf`;
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = downloadFilename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(downloadUrl);

      const includedParts: string[] = ['Cover Page & Index'];
      if (includeAffidavit) includedParts.push('Non-Blacklisting Affidavit');
      if (includeMsmeExemption) includedParts.push('MSME EMD Exemption');
      includedParts.push('4 Vault PDFs');

      showToast(
        'success',
        `${downloadFilename} Compiled`,
        `Includes ${includedParts.join(' + ')} — ready for GeM upload.`,
      );
    } catch (err) {
      showToast(
        'error',
        'Bid pack compilation failed',
        err instanceof Error ? err.message : 'Could not compile PDF.',
      );
    } finally {
      setIsCompiling(false);
    }
  };

  const activeSimulatorCount = [
    simulator.simulated_turnover !== (vault?.turnover_cr ?? 3.5),
    simulator.simulate_missing_bis,
    simulator.simulate_expired_dsc,
    simulator.simulate_missing_maf,
    simulator.simulate_cc_instead_of_crac,
  ].filter(Boolean).length;

  return (
    <div id="top" className="min-h-screen bg-[#F3F0E6] text-[#2B2B2B] flex flex-col">
      <TopBar
        vault={vault}
        activeView={activeView}
        activeSimulatorCount={activeSimulatorCount}
        onSelectView={setActiveView}
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenVault={() => setIsVaultOpen(true)}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {/* Main Workspace driven cleanly by Top Bar Navigation */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16">
        {activeView === 'radar' && (
          <BidRadar
            bids={bids}
            activeBidId={activeBidId}
            auditingBidId={auditingBidId}
            isScanning={isScanning}
            onScanBids={handleScanBids}
            onAuditBid={handleAuditFromRadar}
          />
        )}

        {activeView === 'audits' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-7 xl:col-span-8 min-w-0">
              <ComplianceAudit
                report={report}
                vault={vault}
                isLoading={isAuditing}
                error={auditError}
                includeAffidavit={includeAffidavit}
                includeMsmeExemption={includeMsmeExemption}
                isCompiling={isCompiling}
                onToggleAffidavit={setIncludeAffidavit}
                onToggleMsmeExemption={setIncludeMsmeExemption}
                onPreviewDeclaration={handlePreviewDeclaration}
                onInspectVaultDoc={handleInspectVaultDoc}
                onCompileBidPack={handleCompileBidPack}
                onDraftOemEmail={handleDraftOemEmail}
                onDraftPreBidQuery={handleDraftPreBidQuery}
                onOpenVault={() => setIsVaultOpen(true)}
                onGoToRadar={() => setActiveView('radar')}
              />
            </div>

            <div className="lg:col-span-5 xl:col-span-4 min-w-0">
              <AuditHistory
                history={auditHistory}
                activeHistoryId={activeHistoryId}
                onSelectEntry={handleSelectHistoryEntry}
                onDeleteEntry={handleDeleteHistoryEntry}
                onClearHistory={handleClearHistory}
                onGoToRadar={() => setActiveView('radar')}
              />
            </div>
          </div>
        )}

        {activeView === 'about' && (
          <ImpactMetricsView
            history={auditHistory}
            activeReport={report}
            onGoToRadar={() => setActiveView('radar')}
            onGoToAudits={() => setActiveView('audits')}
          />
        )}
      </main>

      {/* MSME Vault & Simulator Right Sheet Drawer */}
      <SidebarVault
        isOpen={isVaultOpen}
        vault={vault}
        simulator={simulator}
        oemContacts={oemContacts}
        onClose={() => setIsVaultOpen(false)}
        onOpenAbout={() => setIsAboutOpen(true)}
        onChangeSimulator={handleSimulatorChange}
        onResetSimulator={handleResetSimulator}
        onInspectVaultDoc={handleInspectVaultDoc}
        onSaveOemContact={handleSaveOemContact}
        onDeleteOemContact={handleDeleteOemContact}
      />

      {/* Modals */}
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />

      <PreBidQueryModal
        draft={preBidQueryDraft}
        isLoading={isDraftingPreBid}
        onClose={() => {
          setIsDraftingPreBid(false);
          setPreBidQueryDraft(null);
        }}
      />

      <PdfPreviewModal
        isOpen={pdfPreview.isOpen}
        title={pdfPreview.title}
        subtitle={pdfPreview.subtitle}
        blobUrl={pdfPreview.blobUrl}
        filename={pdfPreview.filename}
        isLoading={pdfPreview.isLoading}
        onClose={closePdfPreview}
      />

      <OemEmailModal
        draft={oemEmailDraft}
        oemContacts={oemContacts}
        onClose={() => setOemEmailDraft(null)}
      />

      <UploadModal
        isOpen={isUploadOpen}
        isUploading={isUploading}
        onClose={() => setIsUploadOpen(false)}
        onSubmitFile={handleUploadCustomTender}
      />
    </div>
  );
}
