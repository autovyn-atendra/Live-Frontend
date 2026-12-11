"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import axios from "axios";
import Swal from "sweetalert2";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCurrentUser } from "@/app/hooks/use-current-user";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  FilePlus,
  FlaskConical,
  FolderOpen,
  History,
  Home,
  Keyboard,
  ListChecks,
  Monitor,
  Play,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Upload,
  Wand2,
  XCircle,
} from "lucide-react";

interface ServerOption {
  id: number;
  server_name: string;
  shortcut_name: string;
  server_ip?: string;
  is_active?: boolean | number;
}

interface DesktopItem {
  id: string;
  name: string;
  displayName: string;
  kind: string;
  host?: string;
  port?: string;
  serverId?: number | null;
  pinnedOnDesktop: boolean;
  size?: number;
}

type StepType =
  | "CLICK_TEXT"
  | "DOUBLE_CLICK_TEXT"
  | "CLICK_COORD"
  | "DOUBLE_CLICK_COORD"
  | "RIGHT_CLICK_COORD"
  | "TYPE_TEXT"
  | "PRESS_KEY"
  | "WAIT_FOR_TEXT"
  | "FILL_DATES"
  | "POPUP_CONFIRM"
  | "SLEEP";

interface WorkflowStep {
  id: string;
  type: StepType;
  label: string;
  text?: string;
  value?: string;
  key?: string;
  region?: "full" | "sidebar" | "menubar" | "dialog" | "top";
  x?: number;
  y?: number;
  dateFrom?: string;
  dateUpto?: string;
  clearFirst?: boolean;
  timeoutMs?: number;
  waitMs?: number;
  stopOnDryRun?: boolean;
}

interface CustomWorkflow {
  id: number;
  process_key: string;
  label: string;
  description?: string;
  color: string;
  server_id?: number | null;
  auto_login: boolean;
  steps: WorkflowStep[];
  is_verified: boolean;
  is_active: boolean;
  last_run_at?: string;
  last_run_status?: string;
  last_run_summary?: string;
}

interface RunAuditRecord {
  run_id: number;
  workflow_id?: number;
  process_key?: string;
  workflow_label?: string;
  server_name?: string;
  trigger_source: string;
  status: string;
  started_at: string;
  completed_at?: string;
  duration_ms?: number;
  error_message?: string;
  step_results: Array<{
    index: number;
    type?: string;
    label: string;
    status: string;
    detail?: string;
    durationMs?: number;
    screenshot?: string | null;
  }>;
}

type StudioTab = "desktop" | "builder" | "files" | "history";

const STEP_TYPE_OPTIONS: Array<{ value: StepType; label: string }> = [
  { value: "CLICK_TEXT", label: "Click Text (OCR)" },
  { value: "DOUBLE_CLICK_TEXT", label: "Double-Click Text (OCR)" },
  { value: "CLICK_COORD", label: "Click Coords (X, Y)" },
  { value: "DOUBLE_CLICK_COORD", label: "Double-Click Coords" },
  { value: "RIGHT_CLICK_COORD", label: "Right-Click Coords" },
  { value: "TYPE_TEXT", label: "Type Text / Variable" },
  { value: "PRESS_KEY", label: "Press Key / Shortcut" },
  { value: "WAIT_FOR_TEXT", label: "Wait For Screen Text" },
  { value: "FILL_DATES", label: "Fill Date Range" },
  { value: "POPUP_CONFIRM", label: "Popup Confirm (Yes/OK)" },
  { value: "SLEEP", label: "Wait (ms)" },
];

const COLOR_SWATCHES = ["#2563EB", "#7C3AED", "#059669", "#D97706", "#DC2626", "#0EA5E9"];
const QUICK_VARIABLES = ["{{DATE_FROM}}", "{{DATE_UPTO}}", "{{MONTH_START}}", "{{TODAY}}", "{{APP_USER}}"];

function toastAlert(title: string, icon: "success" | "error" | "warning" | "info") {
  Swal.fire({
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: 3200,
    timerProgressBar: true,
    icon,
    title,
  });
}

export default function RpaAutomationStudioPage() {
  const user = useCurrentUser();
  const compCode = user?.Comp_Code || "devteam";
  const baseUrl = process.env.NEXT_PUBLIC_URL || "http://localhost:5000";

  // Simple 4-tab navigation
  const [activeTab, setActiveTab] = useState<StudioTab>("desktop");
  const [showToolsDrawer, setShowToolsDrawer] = useState<boolean>(false);

  // Server & Data State
  const [servers, setServers] = useState<ServerOption[]>([]);
  const [workflows, setWorkflows] = useState<CustomWorkflow[]>([]);
  const [runs, setRuns] = useState<RunAuditRecord[]>([]);
  const [desktopRdpFiles, setDesktopRdpFiles] = useState<DesktopItem[]>([]);
  const [desktopUserFiles, setDesktopUserFiles] = useState<DesktopItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [studioApiOfflineMsg, setStudioApiOfflineMsg] = useState<string | null>(null);

  // Interactive Virtual Desktop State
  const [selectedServerId, setSelectedServerId] = useState<string>("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isConnectingRdp, setIsConnectingRdp] = useState<boolean>(false);
  const [isRecordMode, setIsRecordMode] = useState<boolean>(false);
  const [isDirectKeyboardOn, setIsDirectKeyboardOn] = useState<boolean>(true);
  const [screenFocused, setScreenFocused] = useState<boolean>(false);
  const [clickKind, setClickKind] = useState<"auto" | "click" | "dblclick" | "rightclick">("auto");
  const [screenImage, setScreenImage] = useState<string | null>(null);
  const [cursorInfo, setCursorInfo] = useState<{ x: number; y: number; kind?: string } | null>(null);
  const [studioLogs, setStudioLogs] = useState<string[]>([]);
  const [typeInputValue, setTypeInputValue] = useState<string>("");
  const [waitPromptText, setWaitPromptText] = useState<string>("PrintView");
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>("");

  // Builder & Instruction Converter State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [wfLabel, setWfLabel] = useState<string>("");
  const [wfDesc, setWfDesc] = useState<string>("");
  const [wfColor, setWfColor] = useState<string>("#2563EB");
  const [autoLogin, setAutoLogin] = useState<boolean>(true);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [steps, setSteps] = useState<WorkflowStep[]>([]);
  const [instructionText, setInstructionText] = useState<string>(
    `Right sidebar me Cost-Sheet par click karo\nUpar ICM Register par click karo\nWait PrintView\nDate From aur Date Upto bharo\nBND select karo\nE-Mail par click karo\nPopup confirm karo`
  );
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Files & .rdp Manager State
  const [newRdpName, setNewRdpName] = useState<string>("");
  const [newRdpHost, setNewRdpHost] = useState<string>("");
  const [newRdpPort, setNewRdpPort] = useState<string>("3389");
  const [newRdpUser, setNewRdpUser] = useState<string>("Administrator");
  const [isCreatingRdp, setIsCreatingRdp] = useState<boolean>(false);

  // Live Test Replay & Scheduler State
  const [isReplaying, setIsReplaying] = useState<boolean>(false);
  const [replayStatusText, setReplayStatusText] = useState<string>("");
  const [isRunningSchedulerAll, setIsRunningSchedulerAll] = useState<boolean>(false);
  const [previewRun, setPreviewRun] = useState<RunAuditRecord | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const replaySseRef = useRef<EventSource | null>(null);
  const logBoxRef = useRef<HTMLDivElement | null>(null);
  const fileUploadRef = useRef<HTMLInputElement | null>(null);
  const clickTimerRef = useRef<any>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const cursorFlashTimerRef = useRef<any>(null);
  const lastWheelAtRef = useRef<number>(0);
  const typeBufferRef = useRef<string>("");
  const typeFlushTimerRef = useRef<any>(null);

  const headers = { compcode: compCode };

  const fetchAllStudioData = async () => {
    setIsLoadingData(true);
    setStudioApiOfflineMsg(null);
    const reqConfig = { headers, params: { compcode: compCode } };

    const [srvRes, wfRes, runRes, deskRes] = await Promise.allSettled([
      axios.get(`${baseUrl}/api/rpa/vynfinance/servers`, reqConfig),
      axios.get(`${baseUrl}/api/rpa/studio/workflows`, reqConfig),
      axios.get(`${baseUrl}/api/rpa/studio/runs?limit=20`, reqConfig),
      axios.get(`${baseUrl}/api/rpa/studio/desktop-files`, reqConfig),
    ]);

    if (srvRes.status === "fulfilled") {
      const srvList: ServerOption[] = srvRes.value.data?.servers || srvRes.value.data?.data || [];
      setServers(srvList);
      if (srvList.length > 0 && (!selectedServerId || !srvList.some((s) => String(s.id) === String(selectedServerId)))) {
        setSelectedServerId(String(srvList[0].id));
      }
    }
    if (wfRes.status === "fulfilled") {
      setWorkflows(wfRes.value.data?.workflows || []);
    } else {
      const status = (wfRes.reason as any)?.response?.status;
      setStudioApiOfflineMsg(
        status === 404
          ? `Backend (${baseUrl}) par Studio API update nahi hui hai (404). Linux server par 'git pull origin main && pm2 restart rpa-backend' run karein.`
          : (wfRes.reason as any)?.response?.data?.error || (wfRes.reason as any)?.message || "Studio backend unreachable."
      );
    }
    if (runRes.status === "fulfilled") setRuns(runRes.value.data?.runs || []);
    if (deskRes.status === "fulfilled") {
      setDesktopRdpFiles(deskRes.value.data?.rdpFiles || []);
      setDesktopUserFiles(deskRes.value.data?.userFiles || []);
    }
    setIsLoadingData(false);
  };

  useEffect(() => {
    fetchAllStudioData();
    return () => {
      if (sseRef.current) sseRef.current.close();
      if (replaySseRef.current) replaySseRef.current.close();
    };
  }, [compCode]);

  useEffect(() => {
    if (logBoxRef.current) logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
  }, [studioLogs]);

  const appendLog = (msg: string) => {
    setStudioLogs((prev) => [...prev.slice(-200), msg]);
  };

  const handleStartInteractiveRdp = async (mode: "desktop" | "rdp" = "desktop") => {
    if (mode === "rdp" && !selectedServerId) {
      toastAlert("Please select a server first.", "warning");
      return;
    }
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    setActiveTab("desktop");
    setIsConnectingRdp(true);
    setScreenImage(null);
    setStudioLogs([
      mode === "desktop"
        ? "🖥️ Starting Clean Linux Desktop Home (100% Manual — ZERO auto-clicks)..."
        : "🚀 Connecting direct RDP window...",
    ]);

    try {
      const res = await axios.post(
        `${baseUrl}/api/rpa/studio/session/start`,
        { mode, serverId: selectedServerId ? Number(selectedServerId) : null, autoLogin: false },
        { headers }
      );
      const sid = res.data?.sessionId;
      if (!sid) throw new Error(res.data?.error || "Failed to obtain sessionId");
      setSessionId(sid);

      const es = new EventSource(`${baseUrl}/api/rpa/studio/session/${encodeURIComponent(sid)}/stream`);
      sseRef.current = es;
      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === "frame" && msg.image) {
            setScreenImage(msg.image);
            setIsConnectingRdp(false);
          } else if (msg.type === "log" && msg.message) {
            appendLog(msg.message);
          } else if (msg.type === "error") {
            appendLog(`❌ ${msg.message || "Session error"}`);
            toastAlert(msg.message || "Session error", "error");
            setIsConnectingRdp(false);
          } else if (msg.type === "closed") {
            appendLog("🔌 Workspace closed.");
            setSessionId(null);
            setIsConnectingRdp(false);
          }
        } catch (_) {}
      };
      es.onerror = () => {
        setIsConnectingRdp(false);
      };
    } catch (err: any) {
      const errMsg = err?.response?.data?.error || err.message || "Failed to start workspace.";
      appendLog(`❌ ${errMsg}`);
      toastAlert(errMsg, "error");
      setIsConnectingRdp(false);
      setSessionId(null);
    }
  };

  const handleCloseInteractiveRdp = async () => {
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    const sid = sessionId;
    setSessionId(null);
    setIsConnectingRdp(false);
    if (sid) {
      await axios.post(`${baseUrl}/api/rpa/studio/session/${encodeURIComponent(sid)}/close`, {}, { headers }).catch(() => {});
    }
  };

  const sendStudioAction = async (payload: Record<string, any>) => {
    if (!sessionId) return null;
    try {
      const res = await axios.post(
        `${baseUrl}/api/rpa/studio/session/${encodeURIComponent(sessionId)}/input`,
        { ...payload, record: isRecordMode },
        { headers }
      );
      if (res.data?.recordedStep) {
        setSteps((prev) => [...prev, res.data.recordedStep]);
        setStatusAnnouncement(`Recorded: ${res.data.recordedStep.label}`);
      }
      return res.data;
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message || "Action failed", "error");
      return null;
    }
  };

  const mapCoords = (clientX: number, clientY: number) => {
    if (!imgRef.current) return null;
    const rect = imgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(1360, Math.round(((clientX - rect.left) / rect.width) * 1360))),
      y: Math.max(0, Math.min(768, Math.round(((clientY - rect.top) / rect.height) * 768))),
    };
  };

  const flashCursor = (pt: { x: number; y: number; kind?: string }) => {
    setCursorInfo(pt);
    if (cursorFlashTimerRef.current) clearTimeout(cursorFlashTimerRef.current);
    cursorFlashTimerRef.current = setTimeout(() => setCursorInfo(null), 500);
  };

  const handleScreenMouseDown = (e: React.MouseEvent<HTMLImageElement>) => {
    if (viewportRef.current) viewportRef.current.focus();
    const pt = mapCoords(e.clientX, e.clientY);
    if (pt) dragStartRef.current = pt;
  };

  const handleScreenMouseUp = async (e: React.MouseEvent<HTMLImageElement>) => {
    if (!sessionId) return;
    const start = dragStartRef.current;
    dragStartRef.current = null;
    const end = mapCoords(e.clientX, e.clientY);
    if (start && end && Math.hypot(end.x - start.x, end.y - start.y) > 14 && e.button === 0) {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }
      await sendStudioAction({ type: "drag", x1: start.x, y1: start.y, x2: end.x, y2: end.y });
    }
  };

  const handleRemoteScreenClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (viewportRef.current) viewportRef.current.focus();
    if (!sessionId) return;
    const pt = mapCoords(e.clientX, e.clientY);
    if (!pt) return;
    flashCursor({ x: pt.x, y: pt.y, kind: clickKind });

    if (clickKind !== "auto") {
      sendStudioAction({ type: clickKind, x: pt.x, y: pt.y });
      return;
    }
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
      flashCursor({ x: pt.x, y: pt.y, kind: "dblclick" });
      sendStudioAction({ type: "dblclick", x: pt.x, y: pt.y });
      return;
    }
    clickTimerRef.current = setTimeout(() => {
      clickTimerRef.current = null;
      sendStudioAction({ type: "click", x: pt.x, y: pt.y });
    }, 220);
  };

  const handleRemoteContextMenu = async (e: React.MouseEvent<HTMLImageElement>) => {
    e.preventDefault();
    if (viewportRef.current) viewportRef.current.focus();
    if (!sessionId) return;
    const pt = mapCoords(e.clientX, e.clientY);
    if (!pt) return;
    flashCursor({ x: pt.x, y: pt.y, kind: "rightclick" });
    await sendStudioAction({ type: "rightclick", x: pt.x, y: pt.y });
  };

  const handleRemoteWheel = (e: React.WheelEvent<HTMLImageElement>) => {
    if (!sessionId) return;
    const now = Date.now();
    if (now - lastWheelAtRef.current < 260) return;
    lastWheelAtRef.current = now;
    const pt = mapCoords(e.clientX, e.clientY);
    if (pt) sendStudioAction({ type: "scroll", x: pt.x, y: pt.y, deltaY: e.deltaY });
  };

  const flushTypeBuffer = () => {
    if (typeFlushTimerRef.current) {
      clearTimeout(typeFlushTimerRef.current);
      typeFlushTimerRef.current = null;
    }
    const text = typeBufferRef.current;
    typeBufferRef.current = "";
    if (text) sendStudioAction({ type: "type", value: text });
  };

  const handleRemoteKeyDown = async (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!sessionId || !isDirectKeyboardOn) return;
    const k = e.key;
    if (k === "Shift" || k === "Control" || k === "Alt" || k === "Meta" || k === "CapsLock" || k === "NumLock") return;
    e.preventDefault();
    e.stopPropagation();

    const specialMap: Record<string, string> = {
      Enter: "Return",
      Escape: "Escape",
      Backspace: "BackSpace",
      Delete: "Delete",
      Tab: "Tab",
      ArrowUp: "Up",
      ArrowDown: "Down",
      ArrowLeft: "Left",
      ArrowRight: "Right",
      Home: "Home",
      End: "End",
      PageUp: "Page_Up",
      PageDown: "Page_Down",
      " ": "space",
    };

    if (e.ctrlKey || e.altKey) {
      flushTypeBuffer();
      const base = specialMap[k] || (k.length === 1 ? k.toLowerCase() : k);
      const mods: string[] = [];
      if (e.ctrlKey) mods.push("Control_L");
      if (e.altKey) mods.push("Alt");
      await sendStudioAction({ type: "key", key: `${mods.join("+")}+${base}` });
      return;
    }
    if (specialMap[k] || /^F\d{1,2}$/.test(k)) {
      flushTypeBuffer();
      await sendStudioAction({ type: "key", key: specialMap[k] || k });
      return;
    }
    if (k.length === 1) {
      typeBufferRef.current += k;
      if (typeFlushTimerRef.current) clearTimeout(typeFlushTimerRef.current);
      typeFlushTimerRef.current = setTimeout(flushTypeBuffer, 75);
    }
  };

  // Macros & Instructions
  const addMacroStep = (preset: "DATES" | "WAIT" | "POPUP" | "SLEEP" | "EMPTY") => {
    const id = `step_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    if (preset === "DATES") {
      setSteps((p) => [
        ...p,
        { id, type: "FILL_DATES", label: "Fill Date Range", dateFrom: "{{DATE_FROM}}", dateUpto: "{{DATE_UPTO}}", timeoutMs: 15000, stopOnDryRun: false },
      ]);
    } else if (preset === "WAIT") {
      const tgt = waitPromptText.trim() || "PrintView";
      setSteps((p) => [...p, { id, type: "WAIT_FOR_TEXT", label: `Wait "${tgt}"`, text: tgt, region: "full", timeoutMs: 30000, stopOnDryRun: false }]);
    } else if (preset === "POPUP") {
      setSteps((p) => [...p, { id, type: "POPUP_CONFIRM", label: "Popup Confirm", text: "Yes", timeoutMs: 12000, stopOnDryRun: false }]);
    } else if (preset === "SLEEP") {
      setSteps((p) => [...p, { id, type: "SLEEP", label: "Wait 2s", waitMs: 2000, stopOnDryRun: false }]);
    } else {
      setSteps((p) => [...p, { id, type: "CLICK_TEXT", label: "Click Text", text: "", region: "full", timeoutMs: 15000, waitMs: 500, stopOnDryRun: false }]);
    }
  };

  const handleParseInstructions = async (appendMode = false) => {
    if (!instructionText.trim()) {
      toastAlert("Write instructions first.", "warning");
      return;
    }
    setIsParsing(true);
    try {
      const res = await axios.post(`${baseUrl}/api/rpa/studio/parse-instructions`, { instructions: instructionText }, { headers });
      const parsed: WorkflowStep[] = res.data?.steps || [];
      setSteps((prev) => (appendMode ? [...prev, ...parsed] : parsed));
      toastAlert(`Converted ${parsed.length} step(s).`, "success");
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message, "error");
    } finally {
      setIsParsing(false);
    }
  };

  const updateStepField = (idx: number, patch: Partial<WorkflowStep>) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };
  const moveStep = (idx: number, dir: -1 | 1) => {
    setSteps((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };
  const removeStep = (idx: number) => setSteps((prev) => prev.filter((_, i) => i !== idx));

  const handleSaveWorkflow = async () => {
    if (!wfLabel.trim()) {
      toastAlert("Enter Workflow Name first.", "warning");
      return null;
    }
    if (steps.length === 0) {
      toastAlert("Add at least 1 step before saving.", "warning");
      return null;
    }
    setIsSaving(true);
    try {
      const payload = {
        label: wfLabel.trim(),
        description: wfDesc.trim(),
        color: wfColor,
        server_id: selectedServerId ? Number(selectedServerId) : null,
        auto_login: autoLogin,
        is_active: isActive,
        steps,
      };
      const res = editingId
        ? await axios.put(`${baseUrl}/api/rpa/studio/workflows/${editingId}`, payload, { headers })
        : await axios.post(`${baseUrl}/api/rpa/studio/workflows`, payload, { headers });
      const saved: CustomWorkflow = res.data?.workflow;
      if (saved?.id) setEditingId(saved.id);
      toastAlert(editingId ? "Workflow updated!" : "Workflow saved!", "success");
      await fetchAllStudioData();
      return saved;
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message, "error");
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadWorkflow = (wf: CustomWorkflow) => {
    setEditingId(wf.id);
    setWfLabel(wf.label);
    setWfDesc(wf.description || "");
    setWfColor(wf.color || "#2563EB");
    if (wf.server_id) setSelectedServerId(String(wf.server_id));
    setAutoLogin(wf.auto_login !== false);
    setIsActive(wf.is_active !== false);
    setSteps(Array.isArray(wf.steps) ? wf.steps : []);
    setActiveTab("builder");
  };

  const handleResetBuilder = () => {
    setEditingId(null);
    setWfLabel("");
    setWfDesc("");
    setWfColor("#2563EB");
    setAutoLogin(true);
    setIsActive(true);
    setSteps([]);
  };

  const handleDeleteWorkflow = async (id: number) => {
    const confirm = await Swal.fire({
      title: "Delete Workflow?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#DC2626",
      confirmButtonText: "Delete",
    });
    if (!confirm.isConfirmed) return;
    await axios.delete(`${baseUrl}/api/rpa/studio/workflows/${id}`, { headers }).catch(() => {});
    if (editingId === id) handleResetBuilder();
    toastAlert("Workflow deleted.", "success");
    fetchAllStudioData();
  };

  const handleRunWorkflowReplay = async (workflowIdOverride?: number, dryRun = false) => {
    let targetId = workflowIdOverride || editingId;
    if (!targetId) {
      const saved = await handleSaveWorkflow();
      if (!saved?.id) return;
      targetId = saved.id;
    }
    if (sessionId) await handleCloseInteractiveRdp();
    if (replaySseRef.current) {
      replaySseRef.current.close();
      replaySseRef.current = null;
    }
    setActiveTab("desktop");
    setIsReplaying(true);
    setScreenImage(null);
    setStudioLogs([`▶ Starting ${dryRun ? "DRY-RUN" : "LIVE TEST"} replay for workflow #${targetId}...`]);
    setReplayStatusText(dryRun ? "Dry-Run running..." : "Live Replay running...");

    const qs = new URLSearchParams();
    if (selectedServerId) qs.set("serverId", selectedServerId);
    qs.set("dryRun", dryRun ? "1" : "0");
    qs.set("compcode", compCode);

    const es = new EventSource(`${baseUrl}/api/rpa/studio/workflows/${targetId}/run-stream?${qs.toString()}`);
    replaySseRef.current = es;
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "frame" && msg.image) setScreenImage(msg.image);
        else if (msg.type === "step") setReplayStatusText(`Step ${msg.step}: ${msg.title}`);
        else if (msg.type === "log" && msg.message) appendLog(msg.message);
        else if (msg.completed) {
          es.close();
          replaySseRef.current = null;
          setIsReplaying(false);
          setReplayStatusText(msg.success ? "✅ Replay completed!" : `❌ Failed: ${msg.error}`);
          toastAlert(msg.success ? "Replay completed!" : msg.error || "Replay failed", msg.success ? "success" : "error");
          fetchAllStudioData();
        }
      } catch (_) {}
    };
    es.onerror = () => {
      es.close();
      replaySseRef.current = null;
      setIsReplaying(false);
      fetchAllStudioData();
    };
  };

  const handleCreateRdpShortcut = async () => {
    if (!newRdpName.trim() || !newRdpHost.trim()) {
      toastAlert("Name and IP Address are required.", "warning");
      return;
    }
    setIsCreatingRdp(true);
    try {
      await axios.post(
        `${baseUrl}/api/rpa/studio/desktop-files/rdp`,
        { name: newRdpName.trim(), host: newRdpHost.trim(), port: newRdpPort.trim() || "3389", username: newRdpUser.trim() },
        { headers }
      );
      toastAlert(`Created '${newRdpName}.rdp'`, "success");
      setNewRdpName("");
      setNewRdpHost("");
      await fetchAllStudioData();
      if (sessionId) await sendStudioAction({ type: "refresh_desktop" });
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message, "error");
    } finally {
      setIsCreatingRdp(false);
    }
  };

  const handleToggleDesktopPin = async (item: DesktopItem) => {
    await axios.post(`${baseUrl}/api/rpa/studio/desktop-files/pin`, { id: item.id, pinned: !item.pinnedOnDesktop }, { headers }).catch(() => {});
    await fetchAllStudioData();
    if (sessionId) await sendStudioAction({ type: "refresh_desktop" });
  };

  const handleUploadDesktopFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await axios.post(
          `${baseUrl}/api/rpa/studio/desktop-files/upload`,
          { fileName: file.name, content: String(reader.result || ""), isBase64: true },
          { headers }
        );
        toastAlert(`Uploaded '${file.name}'!`, "success");
        await fetchAllStudioData();
        if (sessionId) await sendStudioAction({ type: "refresh_desktop" });
      } catch (err: any) {
        toastAlert(err?.response?.data?.error || err.message, "error");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleDeleteDesktopItem = async (item: DesktopItem) => {
    await axios
      .delete(`${baseUrl}/api/rpa/studio/desktop-files`, {
        headers,
        params: { kind: item.kind === "rdp" ? "rdp" : "file", name: item.name },
      })
      .catch(() => {});
    toastAlert(`Deleted '${item.name}'`, "success");
    await fetchAllStudioData();
    if (sessionId) await sendStudioAction({ type: "refresh_desktop" });
  };

  const handleRunAllCustomScheduler = async () => {
    setIsRunningSchedulerAll(true);
    try {
      const res = await axios.post(`${baseUrl}/api/rpa/scheduler/run-custom`, {}, { headers });
      toastAlert(`Scheduler finished (${res.data?.executed || 0} workflow(s))`, res.data?.success ? "success" : "warning");
      fetchAllStudioData();
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message, "error");
    } finally {
      setIsRunningSchedulerAll(false);
    }
  };

  const tabs: Array<{ id: StudioTab; label: string; icon: React.ReactNode }> = [
    { id: "desktop", label: "Virtual Desktop", icon: <Monitor className="w-4 h-4" /> },
    { id: "builder", label: `Process Steps (${steps.length})`, icon: <ListChecks className="w-4 h-4" /> },
    { id: "files", label: `Linux Files & .rdp (${desktopRdpFiles.length + desktopUserFiles.length})`, icon: <FolderOpen className="w-4 h-4" /> },
    { id: "history", label: `Saved & History (${workflows.length})`, icon: <History className="w-4 h-4" /> },
  ];

  return (
    <main className="w-full max-w-full overflow-x-hidden pb-10 space-y-3 text-[#0F172A] dark:text-[#F8FAFC]">
      <div className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </div>

      {/* ── SIMPLE CLEAN HEADER ── */}
      <header className="rounded-lg overflow-hidden border border-borderColor dark:border-[#1E293B] bg-white dark:bg-[#0F172A] shadow-sm">
        <div className="bg-header dark:bg-[#0B1120] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-6 h-6 text-[#38BDF8] flex-shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="font-bold text-base md:text-lg text-white leading-tight truncate">
                RPA Automation Studio
              </h1>
              <p className="text-xs text-[#CBD5E1] truncate">
                Simple Virtual Linux Desktop • Step Builder • Custom Scheduler
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              className="h-8 bg-[#0F172A] text-white border-[#334155] hover:bg-[#1E293B] text-xs font-semibold"
              onClick={fetchAllStudioData}
              disabled={isLoadingData}
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1 ${isLoadingData ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Link
              href="/autovyn/rpa"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded bg-white text-[#0F172A] hover:bg-[#F1F5F9] text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to RPA Hub
            </Link>
          </div>
        </div>

        {/* Clean 4-Tab Bar */}
        <div role="tablist" aria-label="Studio Workspace Sections" className="px-3 pt-2 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap gap-1.5">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-bold rounded-t-md border-b-2 transition ${
                  active
                    ? "bg-white dark:bg-[#0F172A] text-[#2563EB] dark:text-[#60A5FA] border-[#2563EB]"
                    : "text-[#475569] dark:text-[#94A3B8] border-transparent hover:text-[#0F172A] dark:hover:text-white"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {studioApiOfflineMsg && (
        <div className="rounded-lg p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-[#B91C1C] text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
          <span>⚠️ {studioApiOfflineMsg}</span>
          <code className="px-2 py-1 rounded bg-white border border-[#FECACA] text-[#7F1D1D] text-[11px]">
            git pull origin main && pm2 restart rpa-backend
          </code>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: VIRTUAL DESKTOP (FULL WIDTH — SIMPLE & SPACIOUS)          */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "desktop" && (
        <section aria-label="Virtual Linux Desktop" className="rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow-sm p-4 space-y-3">
          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="flex flex-wrap items-center gap-2">
              {!sessionId ? (
                <>
                  <Button
                    size="sm"
                    className="h-9 px-4 bg-[#059669] hover:bg-[#047857] text-white text-xs md:text-sm font-bold"
                    onClick={() => handleStartInteractiveRdp("desktop")}
                    disabled={isConnectingRdp || isReplaying}
                  >
                    <Home className="w-4 h-4 mr-1.5" />
                    {isConnectingRdp ? "Opening Desktop..." : "Open Linux Desktop"}
                  </Button>

                  <div className="flex items-center gap-1.5 pl-2 border-l border-[#CBD5E1] dark:border-[#334155]">
                    <select
                      aria-label="Direct RDP Server"
                      value={selectedServerId}
                      onChange={(e) => setSelectedServerId(e.target.value)}
                      disabled={isReplaying}
                      className="h-9 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold max-w-[220px]"
                    >
                      {servers.length === 0 && <option value="">No Servers</option>}
                      {servers.map((srv) => (
                        <option key={srv.id} value={String(srv.id)}>
                          {srv.server_name} ({srv.server_ip || srv.shortcut_name})
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 text-xs font-bold text-[#2563EB] border-[#BFDBFE]"
                      onClick={() => handleStartInteractiveRdp("rdp")}
                      disabled={isConnectingRdp || isReplaying || !selectedServerId}
                    >
                      <Play className="w-3.5 h-3.5 mr-1" /> Open Direct RDP
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <Button size="sm" variant="outline" className="h-9 text-xs font-bold" onClick={() => sendStudioAction({ type: "show_desktop" })}>
                    <Home className="w-3.5 h-3.5 mr-1 text-[#059669]" /> Desktop Home
                  </Button>
                  <Button size="sm" variant="outline" className="h-9 text-xs font-bold text-[#D97706] border-[#FDE68A]" onClick={() => sendStudioAction({ type: "disconnect_rdp" })}>
                    <Power className="w-3.5 h-3.5 mr-1" /> Disconnect RDP
                  </Button>
                  <Button size="sm" className="h-9 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold" onClick={handleCloseInteractiveRdp}>
                    <Square className="w-3.5 h-3.5 mr-1 fill-current" /> Close Desktop
                  </Button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={isDirectKeyboardOn}
                onClick={() => setIsDirectKeyboardOn((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 h-8 rounded text-xs font-bold border ${
                  isDirectKeyboardOn
                    ? "bg-[#ECFDF5] text-[#059669] border-[#6EE7B7] dark:bg-[#064E3B]/50 dark:text-[#34D399]"
                    : "bg-[#F8FAFC] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
                Keyboard: {isDirectKeyboardOn ? "ON" : "OFF"}
              </button>

              <button
                type="button"
                aria-pressed={isRecordMode}
                onClick={() => setIsRecordMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 h-8 rounded text-xs font-bold border ${
                  isRecordMode
                    ? "bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5] dark:bg-[#450A0A] dark:text-[#FCA5A5]"
                    : "bg-[#F8FAFC] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${isRecordMode ? "animate-pulse" : ""}`} />
                Record Steps: {isRecordMode ? "ON" : "OFF"}
              </button>

              {steps.length > 0 && (
                <Button size="sm" variant="outline" className="h-8 text-xs font-bold text-[#2563EB]" onClick={() => setActiveTab("builder")}>
                  View Recorded ({steps.length}) &rarr;
                </Button>
              )}
            </div>
          </div>

          {/* Clean Status Line Above Screen */}
          <div className="px-3 py-1.5 rounded bg-[#0F172A] text-[#E2E8F0] text-xs font-mono flex flex-wrap items-center justify-between gap-2">
            <span>
              {sessionId
                ? screenFocused && isDirectKeyboardOn
                  ? "⌨️ Screen Active: Seedha keyboard se type karo • Icon select karke 'Open' dabao ya Double-Click karo"
                  : "🖱️ Screen ke andar click karo keyboard & mouse activate karne ke liye"
                : isReplaying
                ? `▶ ${replayStatusText}`
                : "Upaay: 'Open Linux Desktop' dabao -> apni .rdp file par double-click karke connect karo."}
            </span>
            {cursorInfo && (
              <span className="text-[#38BDF8]">
                ({cursorInfo.x}, {cursorInfo.y}) {cursorInfo.kind}
              </span>
            )}
          </div>

          {/* Large Clean 16:9 Screen (Zero Overlays Covering Content!) */}
          <div className="max-w-[1100px] mx-auto w-full">
            <div
              ref={viewportRef}
              tabIndex={0}
              onFocus={() => setScreenFocused(true)}
              onBlur={() => setScreenFocused(false)}
              onKeyDown={handleRemoteKeyDown}
              aria-label="Virtual Linux Desktop Screen"
              className={`relative rounded-lg overflow-hidden bg-[#020617] border-2 outline-none aspect-video flex items-center justify-center ${
                screenFocused && sessionId ? "border-[#38BDF8]" : "border-[#1E293B]"
              }`}
            >
              {screenImage ? (
                <div className="relative w-full h-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={imgRef}
                    src={screenImage}
                    alt="Linux Virtual Desktop and RDP Screen"
                    draggable={false}
                    onMouseDown={handleScreenMouseDown}
                    onMouseUp={handleScreenMouseUp}
                    onClick={handleRemoteScreenClick}
                    onContextMenu={handleRemoteContextMenu}
                    onWheel={handleRemoteWheel}
                    className={`w-full h-full object-fill select-none ${sessionId ? "cursor-crosshair" : "cursor-default"}`}
                  />
                  {cursorInfo && (
                    <div
                      className="pointer-events-none absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-[#38BDF8] bg-[#38BDF8]/30"
                      style={{ left: `${(cursorInfo.x / 1360) * 100}%`, top: `${(cursorInfo.y / 768) * 100}%` }}
                    />
                  )}
                </div>
              ) : (
                <div className="text-center px-6 py-12 max-w-md">
                  <Home className="w-12 h-12 text-[#34D399] mx-auto mb-3 opacity-85" />
                  <p className="text-base font-bold text-[#F8FAFC]">
                    {isConnectingRdp || isReplaying ? "Starting Virtual Desktop..." : "Clean Linux Desktop Ready"}
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">
                    Upar <strong>Open Linux Desktop</strong> button dabaiye. Koi auto-click nahi hoga — aap khud apni .rdp file, Chrome, Files ya Terminal khol sakte hain.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Collapsible Extra Tools & Console Logs (Hidden by default so UI stays super simple) */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowToolsDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#475569] dark:text-[#94A3B8] hover:text-[#2563EB]"
            >
              {showToolsDrawer ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              {showToolsDrawer ? "Hide Extra Keys, Bulk Type & Session Logs" : "Show Extra Keys, Bulk Type & Session Logs"} ({studioLogs.length} logs)
            </button>

            {showToolsDrawer && (
              <div className="mt-3 p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded border border-[#CBD5E1] dark:border-[#334155] overflow-hidden">
                    {(["auto", "click", "dblclick", "rightclick"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setClickKind(k)}
                        className={`px-2.5 h-7 text-xs font-bold ${
                          clickKind === k ? "bg-[#2563EB] text-white" : "bg-white dark:bg-[#0F172A] text-[#475569] dark:text-[#CBD5E1]"
                        }`}
                      >
                        {k === "auto" ? "Auto (1x/2x)" : k === "click" ? "1x Click" : k === "dblclick" ? "2x Click" : "Right Click"}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(["Return", "Tab", "Escape", "Ctrl+M", "Ctrl+A", "Alt+F4", "F1"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        disabled={!sessionId}
                        onClick={() => sendStudioAction({ type: "key", key: k })}
                        className="px-2.5 h-7 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold disabled:opacity-40"
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={typeInputValue}
                    onChange={(e) => setTypeInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && sessionId && typeInputValue) {
                        sendStudioAction({ type: "type", value: typeInputValue });
                        setTypeInputValue("");
                      }
                    }}
                    placeholder="Send text string or variable..."
                    className="flex-1 min-w-[200px] h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs font-bold"
                    disabled={!sessionId || !typeInputValue}
                    onClick={() => {
                      sendStudioAction({ type: "type", value: typeInputValue });
                      setTypeInputValue("");
                    }}
                  >
                    Send
                  </Button>
                  {QUICK_VARIABLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setTypeInputValue(v)}
                      className="px-1.5 py-1 rounded bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#1D4ED8] dark:text-[#93C5FD] text-[10px] font-mono font-bold"
                    >
                      {v}
                    </button>
                  ))}
                </div>

                <div ref={logBoxRef} className="rounded bg-[#020617] border border-[#1E293B] p-2.5 h-36 overflow-y-auto font-mono text-[11px] text-[#CBD5E1] space-y-0.5">
                  {studioLogs.length === 0 ? (
                    <span className="text-[#64748B]">No logs yet.</span>
                  ) : (
                    studioLogs.map((l, i) => <div key={i}>{l}</div>)
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: PROCESS STEPS BUILDER + TEXT CONVERTER                     */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "builder" && (
        <section aria-label="Process Steps Builder" className="grid grid-cols-12 gap-4">
          {/* Left: Write Plain Instructions */}
          <div className="col-span-12 lg:col-span-5 min-w-0 rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow-sm p-4 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-[#E2E8F0] dark:border-[#1E293B]">
              <Wand2 className="w-5 h-5 text-[#7C3AED]" />
              <h2 className="font-bold text-sm md:text-base">Write Step-Wise Instructions</h2>
            </div>

            <label htmlFor="studio-instructions-box" className="block text-xs text-[#475569] dark:text-[#94A3B8]">
              Apni simple bhasha me step-by-step likho (ya Virtual Desktop par Record Steps ON karke click karein):
            </label>
            <textarea
              id="studio-instructions-box"
              rows={8}
              value={instructionText}
              onChange={(e) => setInstructionText(e.target.value)}
              className="w-full p-3 rounded border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-xs font-mono"
            />

            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="h-9 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex-1" onClick={() => handleParseInstructions(false)} disabled={isParsing}>
                <Wand2 className="w-3.5 h-3.5 mr-1.5" />
                {isParsing ? "Converting..." : "Convert Instructions -> Steps"}
              </Button>
              <Button size="sm" variant="outline" className="h-9 text-xs font-bold" onClick={() => handleParseInstructions(true)} disabled={isParsing}>
                + Append
              </Button>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
              <p className="text-xs font-bold text-[#475569] dark:text-[#94A3B8]">Quick Add Macro Step:</p>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" className="h-8 text-xs font-bold" onClick={() => addMacroStep("DATES")}>
                  <Calendar className="w-3.5 h-3.5 mr-1 text-[#2563EB]" /> + Dates
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs font-bold" onClick={() => addMacroStep("POPUP")}>
                  <ShieldCheck className="w-3.5 h-3.5 mr-1 text-[#059669]" /> + Popup OK
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs font-bold" onClick={() => addMacroStep("SLEEP")}>
                  <Clock className="w-3.5 h-3.5 mr-1 text-[#D97706]" /> + Wait 2s
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs font-bold" onClick={() => addMacroStep("EMPTY")}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> + Blank Step
                </Button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={waitPromptText}
                  onChange={(e) => setWaitPromptText(e.target.value)}
                  placeholder="Screen text to wait for..."
                  className="flex-1 h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
                />
                <Button size="sm" variant="outline" className="h-8 text-xs font-bold" onClick={() => addMacroStep("WAIT")}>
                  + Wait Text
                </Button>
              </div>
            </div>
          </div>

          {/* Right: Edit Steps & Save / Test */}
          <div className="col-span-12 lg:col-span-7 min-w-0 rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0] dark:border-[#1E293B]">
              <h2 className="font-bold text-sm md:text-base">Workflow Steps ({steps.length})</h2>
              {editingId && (
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleResetBuilder}>
                  + New Blank
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6">
                <label htmlFor="wf-label" className="block text-xs font-bold mb-1">
                  Process Name *
                </label>
                <input
                  id="wf-label"
                  type="text"
                  value={wfLabel}
                  onChange={(e) => setWfLabel(e.target.value)}
                  placeholder="e.g. Delivery Register Mail"
                  className="w-full h-9 px-3 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold"
                />
              </div>
              <div className="md:col-span-6">
                <label htmlFor="wf-srv" className="block text-xs font-bold mb-1">
                  Target Server (Test / Scheduler)
                </label>
                <select
                  id="wf-srv"
                  value={selectedServerId}
                  onChange={(e) => setSelectedServerId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold"
                >
                  {servers.map((srv) => (
                    <option key={srv.id} value={String(srv.id)}>
                      {srv.server_name} ({srv.server_ip || srv.shortcut_name})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="accent-[#059669]" />
                    Scheduler Active
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input type="checkbox" checked={autoLogin} onChange={(e) => setAutoLogin(e.target.checked)} className="accent-[#2563EB]" />
                    Auto VYNAUTO Login on Replay
                  </label>
                </div>
                <div className="flex items-center gap-1.5">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Color ${c}`}
                      onClick={() => setWfColor(c)}
                      className={`w-5 h-5 rounded-full border-2 ${wfColor === c ? "border-[#0F172A] dark:border-white scale-110" : "border-transparent"}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {steps.length === 0 ? (
                <div className="p-8 text-center rounded border border-dashed border-[#CBD5E1] dark:border-[#334155] text-xs text-[#64748B]">
                  Koi step nahi hai. Left box se instructions convert karein ya Virtual Desktop par Record karein.
                </div>
              ) : (
                steps.map((st, idx) => (
                  <div key={st.id} className="p-3 rounded border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-[#2563EB] text-white text-xs font-bold inline-flex items-center justify-center">{idx + 1}</span>
                        <select
                          value={st.type}
                          onChange={(e) => updateStepField(idx, { type: e.target.value as StepType })}
                          className="h-8 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-bold"
                        >
                          {STEP_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => moveStep(idx, -1)} disabled={idx === 0} className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30" aria-label="Up"><ArrowUp className="w-4 h-4" /></button>
                        <button type="button" onClick={() => moveStep(idx, 1)} disabled={idx === steps.length - 1} className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30" aria-label="Down"><ArrowDown className="w-4 h-4" /></button>
                        <button type="button" onClick={() => removeStep(idx)} className="p-1 rounded text-[#DC2626] hover:bg-[#FEF2F2]" aria-label="Delete"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2">
                      {(st.type === "CLICK_TEXT" || st.type === "DOUBLE_CLICK_TEXT" || st.type === "WAIT_FOR_TEXT" || st.type === "POPUP_CONFIRM") && (
                        <>
                          <input
                            type="text"
                            value={st.text || ""}
                            onChange={(e) => updateStepField(idx, { text: e.target.value, label: `${st.type}: ${e.target.value}` })}
                            placeholder="Target text (e.g. Cost-Sheet)"
                            className="col-span-12 sm:col-span-7 h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
                          />
                          <select
                            value={st.region || "full"}
                            onChange={(e) => updateStepField(idx, { region: e.target.value as any })}
                            className="col-span-12 sm:col-span-5 h-8 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
                          >
                            <option value="full">Full Screen</option>
                            <option value="sidebar">Right Sidebar</option>
                            <option value="menubar">Top Menu</option>
                            <option value="dialog">Center Dialog</option>
                          </select>
                        </>
                      )}
                      {st.type === "TYPE_TEXT" && (
                        <input
                          type="text"
                          value={st.value || ""}
                          onChange={(e) => updateStepField(idx, { value: e.target.value })}
                          placeholder="Text or {{DATE_FROM}}"
                          className="col-span-12 h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
                        />
                      )}
                      {st.type === "PRESS_KEY" && (
                        <input
                          type="text"
                          value={st.key || ""}
                          onChange={(e) => updateStepField(idx, { key: e.target.value })}
                          placeholder="Return, Control_L+m, Escape"
                          className="col-span-12 h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
                        />
                      )}
                      <label className="col-span-12 inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706] cursor-pointer">
                        <input type="checkbox" checked={Boolean(st.stopOnDryRun)} onChange={(e) => updateStepField(idx, { stopOnDryRun: e.target.checked })} className="accent-[#D97706]" />
                        Dry-Run ke time is step se pehle ruk jao
                      </label>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap gap-2">
              <Button size="sm" className="h-9 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold flex-1 min-w-[140px]" onClick={handleSaveWorkflow} disabled={isSaving || steps.length === 0}>
                <Save className="w-4 h-4 mr-1.5" />
                {isSaving ? "Saving..." : editingId ? "Update Process" : "Save Process"}
              </Button>
              <Button size="sm" variant="outline" className="h-9 text-xs font-bold border-[#F59E0B] text-[#B45309]" onClick={() => handleRunWorkflowReplay(undefined, true)} disabled={isReplaying || steps.length === 0}>
                <FlaskConical className="w-4 h-4 mr-1" /> Dry-Run
              </Button>
              <Button size="sm" className="h-9 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold" onClick={() => handleRunWorkflowReplay(undefined, false)} disabled={isReplaying || steps.length === 0}>
                <Play className="w-4 h-4 mr-1" /> Live Test
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: LINUX FILES & .RDP SHORTCUTS MANAGER                      */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "files" && (
        <section aria-label="Linux Files and RDP Manager" className="rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow-sm p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <div>
              <h2 className="font-bold text-base">Linux Desktop Files &amp; .rdp Shortcuts</h2>
              <p className="text-xs text-[#64748B]">Yahan se decide karein ki Linux Desktop Home par kaun-kaun si .rdp aur files dikhein.</p>
            </div>
            <div>
              <input ref={fileUploadRef} type="file" onChange={handleUploadDesktopFile} className="hidden" />
              <Button size="sm" className="h-9 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold" onClick={() => fileUploadRef.current?.click()}>
                <Upload className="w-4 h-4 mr-1.5" /> Upload File to Linux
              </Button>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              <FilePlus className="w-4 h-4 text-[#2563EB]" /> Create New .rdp Shortcut on Linux
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <input type="text" value={newRdpName} onChange={(e) => setNewRdpName(e.target.value)} placeholder="Name (e.g. Dealer4)" className="h-9 px-3 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs" />
              <input type="text" value={newRdpHost} onChange={(e) => setNewRdpHost(e.target.value)} placeholder="IP (e.g. 103.74.65.30)" className="h-9 px-3 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs" />
              <input type="text" value={newRdpPort} onChange={(e) => setNewRdpPort(e.target.value)} placeholder="Port (3389)" className="h-9 px-3 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs" />
              <input type="text" value={newRdpUser} onChange={(e) => setNewRdpUser(e.target.value)} placeholder="Username" className="h-9 px-3 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs" />
              <Button size="sm" className="h-9 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold" onClick={handleCreateRdpShortcut} disabled={isCreatingRdp}>
                {isCreatingRdp ? "Creating..." : "+ Add .rdp"}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {[...desktopRdpFiles, ...desktopUserFiles].map((item) => (
              <div key={item.id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 min-w-0 cursor-pointer flex-1 text-xs font-semibold">
                  <input type="checkbox" checked={item.pinnedOnDesktop} onChange={() => handleToggleDesktopPin(item)} className="accent-[#059669]" />
                  <span className="truncate" title={item.name}>
                    {item.kind === "rdp" ? "🖥️" : "📄"} {item.displayName}
                  </span>
                </label>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {item.kind === "rdp" && sessionId && (
                    <button
                      type="button"
                      onClick={() => {
                        sendStudioAction({ type: "launch_rdp", shortcut: item.name, serverId: item.serverId });
                        setActiveTab("desktop");
                      }}
                      className="px-2 py-1 rounded bg-[#2563EB] text-white text-[11px] font-bold"
                    >
                      Open
                    </button>
                  )}
                  <button type="button" onClick={() => handleDeleteDesktopItem(item)} className="p-1.5 text-[#DC2626] hover:bg-[#FEF2F2] rounded" aria-label={`Delete ${item.name}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* TAB 4: SAVED WORKFLOWS & RUN AUDIT HISTORY                        */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      {activeTab === "history" && (
        <section aria-label="Saved Workflows and Run History" className="grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-span-6 min-w-0 rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow-sm p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0] dark:border-[#1E293B]">
              <h2 className="font-bold text-base">Saved Processes ({workflows.length})</h2>
              <Button size="sm" className="h-8 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold" onClick={handleRunAllCustomScheduler} disabled={isRunningSchedulerAll}>
                <Play className="w-3.5 h-3.5 mr-1" />
                {isRunningSchedulerAll ? "Running..." : "Run Scheduler Now"}
              </Button>
            </div>

            {workflows.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4">Koi saved workflow nahi hai.</p>
            ) : (
              <div className="space-y-2">
                {workflows.map((wf) => (
                  <div key={wf.id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: wf.color || "#2563EB" }} />
                        <span className="font-bold text-xs md:text-sm truncate">{wf.label}</span>
                        {wf.is_verified && <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#059669] text-[10px] font-bold">Verified</span>}
                      </div>
                      <p className="text-[11px] text-[#64748B] truncate mt-0.5">{wf.steps?.length || 0} steps • Last: {wf.last_run_status || "Never"}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs font-bold" onClick={() => handleLoadWorkflow(wf)}>Edit</Button>
                      <Button size="sm" className="h-8 px-2.5 text-xs font-bold bg-[#2563EB] text-white" onClick={() => handleRunWorkflowReplay(wf.id, false)} disabled={isReplaying}>
                        <Play className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs text-[#DC2626]" onClick={() => handleDeleteWorkflow(wf.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="col-span-12 lg:col-span-6 min-w-0 rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow-sm p-4 space-y-3">
            <h2 className="font-bold text-base pb-2 border-b border-[#E2E8F0] dark:border-[#1E293B]">Run Audit History ({runs.length})</h2>
            {runs.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4">No runs recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-[450px] overflow-y-auto pr-1">
                {runs.map((r) => (
                  <div key={r.run_id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {r.status === "SUCCESS" ? <CheckCircle2 className="w-4 h-4 text-[#059669]" /> : <XCircle className="w-4 h-4 text-[#DC2626]" />}
                        <span className="font-bold truncate">{r.workflow_label || r.process_key}</span>
                        <span className="px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-bold">{r.trigger_source}</span>
                      </div>
                      <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                        {r.server_name} • {r.duration_ms ? `${Math.round(r.duration_ms / 1000)}s` : "-"} • {r.started_at ? new Date(r.started_at).toLocaleString() : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-xs font-bold flex-shrink-0"
                      onClick={() => {
                        setPreviewRun(r);
                        const firstShot = r.step_results?.find((sr) => sr.screenshot)?.screenshot || null;
                        setPreviewImageUrl(firstShot ? `${baseUrl}/api/rpa/screenshots/${encodeURIComponent(firstShot)}` : null);
                      }}
                    >
                      <Eye className="w-3.5 h-3.5 mr-1" /> Steps
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── SCREENSHOT AUDIT DIALOG ── */}
      <Dialog open={Boolean(previewRun)} onOpenChange={(open) => !open && setPreviewRun(null)}>
        <DialogContent className="max-w-4xl bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] border border-[#CBD5E1] dark:border-[#1E293B]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Run #{previewRun?.run_id} — {previewRun?.workflow_label} ({previewRun?.status})
            </DialogTitle>
          </DialogHeader>
          {previewRun?.error_message && (
            <div className="p-2.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] text-xs font-mono">
              {previewRun.error_message}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 max-h-[65vh] overflow-y-auto">
            <div className="md:col-span-5 space-y-1.5">
              {(previewRun?.step_results || []).map((sr, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPreviewImageUrl(sr.screenshot ? `${baseUrl}/api/rpa/screenshots/${encodeURIComponent(sr.screenshot)}` : null)}
                  className="w-full text-left p-2 rounded border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-[#EFF6FF] dark:hover:bg-[#1E293B] text-xs"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>#{sr.index} {sr.label}</span>
                    <span className={sr.status === "FAILED" ? "text-[#DC2626]" : "text-[#059669]"}>{sr.status}</span>
                  </div>
                  {sr.detail && <p className="text-[11px] text-[#64748B] mt-0.5">{sr.detail}</p>}
                </button>
              ))}
            </div>
            <div className="md:col-span-7 rounded bg-[#020617] border border-[#1E293B] p-2 flex items-center justify-center min-h-[260px]">
              {previewImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewImageUrl} alt="Step screenshot" className="max-w-full max-h-[55vh] rounded" />
              ) : (
                <span className="text-xs text-[#64748B]">Select a step on the left to inspect its screenshot.</span>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
