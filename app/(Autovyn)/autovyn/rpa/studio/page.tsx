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
  Clock,
  Copy,
  Eye,
  FilePlus,
  FlaskConical,
  FolderOpen,
  History,
  Home,
  Keyboard,
  Maximize2,
  Minimize2,
  Monitor,
  MousePointerClick,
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

interface ServerOption {
  id: number;
  server_name: string;
  shortcut_name: string;
  server_ip?: string;
  is_active?: boolean | number;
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

const STEP_TYPE_OPTIONS: Array<{ value: StepType; label: string }> = [
  { value: "CLICK_TEXT", label: "Click Text (OCR)" },
  { value: "DOUBLE_CLICK_TEXT", label: "Double-Click Text (OCR)" },
  { value: "CLICK_COORD", label: "Click Exact Coords (X, Y)" },
  { value: "DOUBLE_CLICK_COORD", label: "Double-Click Exact Coords" },
  { value: "RIGHT_CLICK_COORD", label: "Right-Click Exact Coords" },
  { value: "TYPE_TEXT", label: "Type Text / Variable" },
  { value: "PRESS_KEY", label: "Press Key / Shortcut" },
  { value: "WAIT_FOR_TEXT", label: "Wait For Screen Text" },
  { value: "FILL_DATES", label: "Fill Date Range (From..Upto)" },
  { value: "POPUP_CONFIRM", label: "Handle Popup Confirm" },
  { value: "SLEEP", label: "Wait / Sleep (ms)" },
];

const COLOR_SWATCHES = [
  "#2563EB",
  "#7C3AED",
  "#059669",
  "#D97706",
  "#DC2626",
  "#0EA5E9",
];

const QUICK_VARIABLES = [
  "{{DATE_FROM}}",
  "{{DATE_UPTO}}",
  "{{MONTH_START}}",
  "{{TODAY}}",
  "{{APP_USER}}",
];

function toastAlert(title: string, icon: "success" | "error" | "warning" | "info") {
  Swal.fire({
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: 3500,
    timerProgressBar: true,
    icon,
    title,
  });
}

export default function RpaAutomationStudioPage() {
  const user = useCurrentUser();
  const compCode = user?.Comp_Code || "devteam";
  const baseUrl = process.env.NEXT_PUBLIC_URL || "http://localhost:5000";

  // Server & Stored Data State
  const [servers, setServers] = useState<ServerOption[]>([]);
  const [workflows, setWorkflows] = useState<CustomWorkflow[]>([]);
  const [runs, setRuns] = useState<RunAuditRecord[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Backend Studio API status check
  const [studioApiOfflineMsg, setStudioApiOfflineMsg] = useState<string | null>(null);

  // Builder Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [wfLabel, setWfLabel] = useState<string>("");
  const [wfDesc, setWfDesc] = useState<string>("");
  const [wfColor, setWfColor] = useState<string>("#2563EB");
  const [selectedServerId, setSelectedServerId] = useState<string>("");
  const [autoLogin, setAutoLogin] = useState<boolean>(true);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [steps, setSteps] = useState<WorkflowStep[]>([]);

  // Instruction Box Converter State
  const [instructionText, setInstructionText] = useState<string>(
    `Right sidebar me Cost-Sheet par click karo\nUpar ICM Register par click karo\nWait PrintView\nDate From aur Date Upto bharo\nBND select karo\nE-Mail par click karo\nPopup confirm karo`
  );
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Interactive RDP Studio Session State
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isConnectingRdp, setIsConnectingRdp] = useState<boolean>(false);
  const [isRecordMode, setIsRecordMode] = useState<boolean>(false);
  const [isExpandedScreen, setIsExpandedScreen] = useState<boolean>(false);
  const [isDirectKeyboardOn, setIsDirectKeyboardOn] = useState<boolean>(true);
  const [screenFocused, setScreenFocused] = useState<boolean>(false);
  const [clickKind, setClickKind] = useState<"auto" | "click" | "dblclick" | "rightclick">("auto");
  const [screenImage, setScreenImage] = useState<string | null>(null);
  const [cursorInfo, setCursorInfo] = useState<{ x: number; y: number; kind?: string } | null>(null);
  const cursorFlashTimerRef = useRef<any>(null);
  const [studioLogs, setStudioLogs] = useState<string[]>([]);
  const [typeInputValue, setTypeInputValue] = useState<string>("");
  const [waitPromptText, setWaitPromptText] = useState<string>("PrintView");
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>("");

  // Linux Desktop Files & .rdp Shortcuts Manager State
  const [desktopRdpFiles, setDesktopRdpFiles] = useState<DesktopItem[]>([]);
  const [desktopUserFiles, setDesktopUserFiles] = useState<DesktopItem[]>([]);
  const [newRdpName, setNewRdpName] = useState<string>("");
  const [newRdpHost, setNewRdpHost] = useState<string>("");
  const [newRdpPort, setNewRdpPort] = useState<string>("3389");
  const [newRdpUser, setNewRdpUser] = useState<string>("Administrator");
  const [newRdpAlias, setNewRdpAlias] = useState<string>("");
  const [isCreatingRdp, setIsCreatingRdp] = useState<boolean>(false);
  const fileUploadRef = useRef<HTMLInputElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const clickTimerRef = useRef<any>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastWheelAtRef = useRef<number>(0);
  const typeBufferRef = useRef<string>("");
  const typeFlushTimerRef = useRef<any>(null);

  // Live Replay / Test Stream State
  const [isReplaying, setIsReplaying] = useState<boolean>(false);
  const [replayStatusText, setReplayStatusText] = useState<string>("");
  const [isRunningSchedulerAll, setIsRunningSchedulerAll] = useState<boolean>(false);

  // Audit Screenshot Preview Modal State
  const [previewRun, setPreviewRun] = useState<RunAuditRecord | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const replaySseRef = useRef<EventSource | null>(null);
  const logBoxRef = useRef<HTMLDivElement | null>(null);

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
    } else {
      toastAlert("Could not load RPA servers from backend.", "error");
    }

    if (wfRes.status === "fulfilled") {
      setWorkflows(wfRes.value.data?.workflows || []);
    } else {
      const status = (wfRes.reason as any)?.response?.status;
      if (status === 404) {
        setStudioApiOfflineMsg(
          `Backend (${baseUrl}) par Studio API update nahi hui hai (404). Linux server par 'git pull origin main && pm2 restart rpa-backend' run karein.`
        );
      } else {
        setStudioApiOfflineMsg((wfRes.reason as any)?.response?.data?.error || (wfRes.reason as any)?.message || "Studio backend unreachable.");
      }
    }

    if (runRes.status === "fulfilled") {
      setRuns(runRes.value.data?.runs || []);
    }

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
    if (logBoxRef.current) {
      logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
    }
  }, [studioLogs]);

  const appendLog = (msg: string) => {
    setStudioLogs((prev) => [...prev.slice(-250), msg]);
  };

  // Open Clean Linux Desktop Home (ZERO auto-clicks, ZERO auto-RDP) or optional direct RDP
  const handleStartInteractiveRdp = async (mode: "desktop" | "rdp" = "desktop") => {
    if (mode === "rdp" && !selectedServerId) {
      toastAlert("Please select a target server first.", "warning");
      return;
    }
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    setIsConnectingRdp(true);
    setScreenImage(null);
    setStudioLogs([
      mode === "desktop"
        ? "🖥️ Opening Clean Linux Desktop Home (100% Manual Control — ZERO auto-clicks)..."
        : "🚀 Connecting direct RDP window (Manual Control)...",
    ]);
    setStatusAnnouncement(mode === "desktop" ? "Opening Linux Desktop Home" : "Connecting RDP");

    try {
      const res = await axios.post(
        `${baseUrl}/api/rpa/studio/session/start`,
        {
          mode,
          serverId: selectedServerId ? Number(selectedServerId) : null,
          autoLogin: false,
        },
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
            if (msg.cursor) setCursorInfo(msg.cursor);
            setIsConnectingRdp(false);
          } else if (msg.type === "cursor") {
            setCursorInfo({ x: msg.x, y: msg.y, kind: msg.kind });
          } else if (msg.type === "log" && msg.message) {
            appendLog(msg.message);
          } else if (msg.type === "error") {
            appendLog(`❌ ${msg.message || "Session error"}`);
            toastAlert(msg.message || "Interactive session error", "error");
            setIsConnectingRdp(false);
          } else if (msg.type === "closed") {
            appendLog("🔌 Workspace session closed.");
            setSessionId(null);
            setIsConnectingRdp(false);
          }
        } catch (_) {}
      };
      es.onerror = () => {
        appendLog("⚠️ SSE stream disconnected.");
        setIsConnectingRdp(false);
      };
    } catch (err: any) {
      const errMsg = err?.response?.data?.error || err.message || "Could not start interactive session.";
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
      try {
        await axios.post(`${baseUrl}/api/rpa/studio/session/${encodeURIComponent(sid)}/close`, {}, { headers });
      } catch (_) {}
    }
    setStatusAnnouncement("Workspace session closed");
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
        setStatusAnnouncement(`Recorded step: ${res.data.recordedStep.label}`);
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
    if (start && end && (Math.hypot(end.x - start.x, end.y - start.y) > 14) && e.button === 0) {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }
      await sendStudioAction({ type: "drag", x1: start.x, y1: start.y, x2: end.x, y2: end.y });
    }
  };

  const flashCursor = (pt: { x: number; y: number; kind?: string }) => {
    setCursorInfo(pt);
    if (cursorFlashTimerRef.current) clearTimeout(cursorFlashTimerRef.current);
    cursorFlashTimerRef.current = setTimeout(() => setCursorInfo(null), 550);
  };

  // Smart Mouse Handler: Single-Click vs Double-Click automatically like Windows!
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
    setCursorInfo({ x: pt.x, y: pt.y, kind: "rightclick" });
    await sendStudioAction({ type: "rightclick", x: pt.x, y: pt.y });
  };

  const handleRemoteWheel = (e: React.WheelEvent<HTMLImageElement>) => {
    if (!sessionId) return;
    const now = Date.now();
    if (now - lastWheelAtRef.current < 260) return;
    lastWheelAtRef.current = now;
    const pt = mapCoords(e.clientX, e.clientY);
    if (!pt) return;
    sendStudioAction({ type: "scroll", x: pt.x, y: pt.y, deltaY: e.deltaY });
  };

  // Full Physical Keyboard Passthrough directly to Linux Desktop / Connected RDP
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
    if (k === "Shift" || k === "Control" || k === "Alt" || k === "Meta" || k === "CapsLock" || k === "NumLock") {
      return;
    }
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

  // Linux Desktop File & .rdp Manager Handlers
  const handleCreateRdpShortcut = async () => {
    if (!newRdpName.trim() || !newRdpHost.trim()) {
      toastAlert("Shortcut Name and Host IP are required.", "warning");
      return;
    }
    setIsCreatingRdp(true);
    try {
      await axios.post(
        `${baseUrl}/api/rpa/studio/desktop-files/rdp`,
        {
          name: newRdpName.trim(),
          host: newRdpHost.trim(),
          port: newRdpPort.trim() || "3389",
          username: newRdpUser.trim(),
          alias: newRdpAlias.trim(),
        },
        { headers }
      );
      toastAlert(`.rdp shortcut '${newRdpName}' added to Linux!`, "success");
      setNewRdpName("");
      setNewRdpHost("");
      setNewRdpAlias("");
      await fetchAllStudioData();
      if (sessionId) await sendStudioAction({ type: "refresh_desktop" });
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message, "error");
    } finally {
      setIsCreatingRdp(false);
    }
  };

  const handleToggleDesktopPin = async (item: DesktopItem) => {
    try {
      await axios.post(
        `${baseUrl}/api/rpa/studio/desktop-files/pin`,
        { id: item.id, pinned: !item.pinnedOnDesktop },
        { headers }
      );
      await fetchAllStudioData();
      if (sessionId) await sendStudioAction({ type: "refresh_desktop" });
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message, "error");
    }
  };

  const handleUploadDesktopFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await axios.post(
          `${baseUrl}/api/rpa/studio/desktop-files/upload`,
          {
            fileName: file.name,
            content: String(reader.result || ""),
            isBase64: true,
          },
          { headers }
        );
        toastAlert(`Uploaded '${file.name}' to Linux Desktop!`, "success");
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
    try {
      await axios.delete(`${baseUrl}/api/rpa/studio/desktop-files`, {
        headers,
        params: { kind: item.kind === "rdp" ? "rdp" : "file", name: item.name },
      });
      toastAlert(`Removed '${item.name}' from Linux.`, "success");
      await fetchAllStudioData();
      if (sessionId) await sendStudioAction({ type: "refresh_desktop" });
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message, "error");
    }
  };

  const handleSendTextToRdp = async () => {
    if (!sessionId || !typeInputValue) return;
    await sendStudioAction({ type: "type", value: typeInputValue });
    setTypeInputValue("");
  };

  const handleSendKeyToRdp = async (keyName: string) => {
    if (!sessionId) return;
    await sendStudioAction({ type: "key", key: keyName });
  };

  // Add Helper Macro Steps Directly
  const addMacroStep = (preset: "DATES" | "WAIT" | "POPUP" | "SLEEP" | "EMPTY") => {
    const id = `step_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    if (preset === "DATES") {
      setSteps((p) => [
        ...p,
        {
          id,
          type: "FILL_DATES",
          label: "Fill Date Range ({{DATE_FROM}} .. {{DATE_UPTO}})",
          dateFrom: "{{DATE_FROM}}",
          dateUpto: "{{DATE_UPTO}}",
          timeoutMs: 15000,
          stopOnDryRun: false,
        },
      ]);
    } else if (preset === "WAIT") {
      const tgt = waitPromptText.trim() || "PrintView";
      setSteps((p) => [
        ...p,
        {
          id,
          type: "WAIT_FOR_TEXT",
          label: `Wait for "${tgt}"`,
          text: tgt,
          region: "full",
          timeoutMs: 30000,
          stopOnDryRun: false,
        },
      ]);
    } else if (preset === "POPUP") {
      setSteps((p) => [
        ...p,
        {
          id,
          type: "POPUP_CONFIRM",
          label: "Handle Confirmation / Popup (Yes / Run / OK)",
          text: "Yes",
          timeoutMs: 12000,
          stopOnDryRun: false,
        },
      ]);
    } else if (preset === "SLEEP") {
      setSteps((p) => [
        ...p,
        {
          id,
          type: "SLEEP",
          label: "Wait 2 seconds",
          waitMs: 2000,
          stopOnDryRun: false,
        },
      ]);
    } else {
      setSteps((p) => [
        ...p,
        {
          id,
          type: "CLICK_TEXT",
          label: "Click Menu / Button",
          text: "",
          region: "full",
          timeoutMs: 15000,
          waitMs: 500,
          stopOnDryRun: false,
        },
      ]);
    }
  };

  // Convert Plain Step-Wise Instructions -> Structured Step Cards
  const handleParseInstructions = async (appendMode = false) => {
    if (!instructionText.trim()) {
      toastAlert("Write step-wise instructions first.", "warning");
      return;
    }
    setIsParsing(true);
    try {
      const res = await axios.post(
        `${baseUrl}/api/rpa/studio/parse-instructions`,
        { instructions: instructionText },
        { headers }
      );
      const parsed: WorkflowStep[] = res.data?.steps || [];
      setSteps((prev) => (appendMode ? [...prev, ...parsed] : parsed));
      toastAlert(`Converted ${parsed.length} step(s) successfully.`, "success");
      setStatusAnnouncement(`Converted ${parsed.length} instruction steps.`);
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message || "Parse failed", "error");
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

  const removeStep = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx));
  };

  // Save Workflow to DB
  const handleSaveWorkflow = async () => {
    if (!wfLabel.trim()) {
      toastAlert("Please enter a Workflow Name.", "warning");
      return null;
    }
    if (steps.length === 0) {
      toastAlert("Add or record at least 1 step before saving.", "warning");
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
      toastAlert(err?.response?.data?.error || err.message || "Failed to save workflow", "error");
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadWorkflowIntoBuilder = (wf: CustomWorkflow) => {
    setEditingId(wf.id);
    setWfLabel(wf.label);
    setWfDesc(wf.description || "");
    setWfColor(wf.color || "#2563EB");
    if (wf.server_id) setSelectedServerId(String(wf.server_id));
    setAutoLogin(wf.auto_login !== false);
    setIsActive(wf.is_active !== false);
    setSteps(Array.isArray(wf.steps) ? wf.steps : []);
    toastAlert(`Loaded "${wf.label}" into Studio builder.`, "info");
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
      title: "Delete Custom Workflow?",
      text: "This workflow will be removed from Studio & Scheduler.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#DC2626",
      confirmButtonText: "Delete",
    });
    if (!confirm.isConfirmed) return;
    try {
      await axios.delete(`${baseUrl}/api/rpa/studio/workflows/${id}`, { headers });
      if (editingId === id) handleResetBuilder();
      toastAlert("Workflow deleted.", "success");
      fetchAllStudioData();
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message, "error");
    }
  };

  // Run Live Replay or Dry-Run via SSE Stream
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

    setIsReplaying(true);
    setScreenImage(null);
    setStudioLogs([`▶ Starting ${dryRun ? "DRY-RUN" : "LIVE TEST"} replay for workflow #${targetId}...`]);
    setReplayStatusText(dryRun ? "Dry-Run executing..." : "Live Test Replay executing...");

    const qs = new URLSearchParams();
    if (selectedServerId) qs.set("serverId", selectedServerId);
    qs.set("dryRun", dryRun ? "1" : "0");
    qs.set("compcode", compCode);

    const es = new EventSource(`${baseUrl}/api/rpa/studio/workflows/${targetId}/run-stream?${qs.toString()}`);
    replaySseRef.current = es;
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "frame" && msg.image) {
          setScreenImage(msg.image);
          if (msg.cursor) setCursorInfo(msg.cursor);
        } else if (msg.type === "cursor") {
          setCursorInfo({ x: msg.x, y: msg.y, kind: msg.kind });
        } else if (msg.type === "step") {
          setReplayStatusText(`Step ${msg.step}: ${msg.title}`);
        } else if (msg.type === "log" && msg.message) {
          appendLog(msg.message);
        } else if (msg.completed) {
          es.close();
          replaySseRef.current = null;
          setIsReplaying(false);
          setReplayStatusText(msg.success ? "✅ Replay completed cleanly!" : `❌ Failed: ${msg.error || "Unknown error"}`);
          toastAlert(msg.success ? "Replay completed!" : msg.error || "Replay failed", msg.success ? "success" : "error");
          fetchAllStudioData();
        }
      } catch (_) {}
    };
    es.onerror = () => {
      es.close();
      replaySseRef.current = null;
      setIsReplaying(false);
      setReplayStatusText("Stream ended.");
      fetchAllStudioData();
    };
  };

  const handleRunAllCustomScheduler = async () => {
    setIsRunningSchedulerAll(true);
    try {
      const res = await axios.post(`${baseUrl}/api/rpa/scheduler/run-custom`, {}, { headers });
      toastAlert(`Scheduler run finished (${res.data?.executed || 0} workflow(s))`, res.data?.success ? "success" : "warning");
      fetchAllStudioData();
    } catch (err: any) {
      toastAlert(err?.response?.data?.error || err.message || "Scheduler trigger failed", "error");
    } finally {
      setIsRunningSchedulerAll(false);
    }
  };

  return (
    <main className="grid grid-cols-12 gap-3 pb-12 w-full max-w-full overflow-x-hidden text-[#0F172A] dark:text-[#F8FAFC]">
      {/* Accessible live status announcements */}
      <div className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </div>

      {/* ── HEADER ── */}
      <header className="col-span-12 min-w-0">
        <div className="rounded-t bg-header dark:bg-[#0B1120] px-4 md:px-6 py-3 border border-[#1E3A8A] dark:border-[#1E293B]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Sparkles className="w-7 h-7 text-[#38BDF8]" aria-hidden="true" />
              <div>
                <h1 className="font-bold text-base md:text-xl text-white uppercase tracking-wide">
                  RPA No-Code Automation Studio
                </h1>
                <p className="text-xs md:text-sm text-[#CBD5E1]">
                  Live Interactive RDP Click Recorder, Step-Wise Instruction Converter &amp; Scheduler Replay
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                className="h-9 bg-[#0F172A] text-white border-[#334155] hover:bg-[#1E293B] text-xs font-semibold"
                onClick={handleRunAllCustomScheduler}
                disabled={isRunningSchedulerAll}
              >
                <Play className="w-3.5 h-3.5 mr-1.5 text-[#34D399]" />
                {isRunningSchedulerAll ? "Running Scheduler..." : "Run Custom Scheduler Now"}
              </Button>

              <Link
                href="/autovyn/rpa"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded bg-white text-[#0F172A] hover:bg-[#F1F5F9] text-xs font-bold shadow-sm transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to RPA Master Hub
              </Link>
            </div>
          </div>
        </div>

        {/* Info Strip */}
        <div className="rounded-b px-4 py-2 bg-white dark:bg-[#0F172A] border border-t-0 border-borderColor dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-semibold text-[#2563EB]">
              Custom Workflows: {workflows.length}
            </span>
            <span className="font-semibold text-[#059669]">
              Scheduler Active: {workflows.filter((w) => w.is_active).length}
            </span>
            <span className="font-semibold text-[#7C3AED]">
              API Endpoint: <code className="px-1.5 py-0.5 rounded bg-[#F1F5F9] dark:bg-[#1E293B]">/api/rpa/scheduler/run-custom</code>
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={fetchAllStudioData}
            disabled={isLoadingData}
          >
            <RefreshCw className={`w-3 h-3 mr-1 ${isLoadingData ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Backend Status Warning if Studio API not pulled on server yet */}
        {studioApiOfflineMsg && (
          <div className="mt-2 rounded px-4 py-2.5 bg-[#FEF2F2] border border-[#FCA5A5] text-[#B91C1C] text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
            <span>⚠️ {studioApiOfflineMsg}</span>
            <code className="px-2 py-1 rounded bg-white border border-[#FECACA] text-[#7F1D1D] text-[11px]">
              cd /home/autovyn-uat/htdocs/uat.autovyn.com/project/rpa_backend &amp;&amp; git pull origin main &amp;&amp; pm2 restart rpa-backend
            </code>
          </div>
        )}

        {/* Quick 3-Step Visual Guide */}
        <div className="mt-2 rounded px-4 py-2 bg-[#EFF6FF] dark:bg-[#0B1120] border border-[#BFDBFE] dark:border-[#1E293B] text-[11px] md:text-xs text-[#1E3A8A] dark:text-[#93C5FD] flex flex-wrap items-center gap-3">
          <span className="font-bold">100% Manual Workspace:</span>
          <span><strong>1.</strong> Click <strong>Open Linux Desktop Home</strong> (Zero auto-click!)</span>
          <span>•</span>
          <span><strong>2.</strong> Screen par double-click karke khud RDP / files kholo aur screen par click karke seedha keyboard se type karo</span>
          <span>•</span>
          <span><strong>3.</strong> Jab steps save karne hon tab <strong>Record Mode: ON</strong> karein ya neeche <strong>Instructions Converter</strong> use karein!</span>
        </div>
      </header>

      {/* ── LEFT: INTERACTIVE RDP + RECORDING VIEWPORT ── */}
      <section
        className={`col-span-12 ${isExpandedScreen ? "" : "xl:col-span-7"} min-w-0 flex flex-col gap-4`}
        aria-label="Interactive Linux Desktop and RDP Screen"
      >
        <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow p-3 md:p-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="flex items-center gap-2 min-w-0">
              <Monitor className="w-5 h-5 text-[#2563EB] flex-shrink-0" aria-hidden="true" />
              <h2 className="font-bold text-sm md:text-base truncate">
                1. Virtual Linux Desktop &amp; Manual RDP Screen
              </h2>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2 text-xs font-bold"
                onClick={() => setIsExpandedScreen((v) => !v)}
                title={isExpandedScreen ? "Compact split view" : "Expand screen full width"}
              >
                {isExpandedScreen ? <Minimize2 className="w-3.5 h-3.5 mr-1" /> : <Maximize2 className="w-3.5 h-3.5 mr-1" />}
                {isExpandedScreen ? "Split View" : "Expand Screen"}
              </Button>
              {!sessionId ? (
                <>
                  <Button
                    size="sm"
                    className="h-8 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-sm"
                    onClick={() => handleStartInteractiveRdp("desktop")}
                    disabled={isConnectingRdp || isReplaying}
                  >
                    <Home className="w-3.5 h-3.5 mr-1.5" />
                    {isConnectingRdp ? "Opening Desktop..." : "Open Linux Desktop Home"}
                  </Button>

                  <select
                    id="studio-server-select"
                    aria-label="Target Server"
                    value={selectedServerId}
                    onChange={(e) => setSelectedServerId(e.target.value)}
                    disabled={isReplaying}
                    className="h-8 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold max-w-[190px]"
                  >
                    {servers.length === 0 && <option value="">No Servers Found</option>}
                    {servers.map((srv) => (
                      <option key={srv.id} value={String(srv.id)}>
                        {srv.server_name} ({srv.server_ip || srv.shortcut_name})
                      </option>
                    ))}
                  </select>

                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs font-bold text-[#2563EB] border-[#BFDBFE]"
                    onClick={() => handleStartInteractiveRdp("rdp")}
                    disabled={isConnectingRdp || isReplaying || !selectedServerId}
                    title="Directly open selected RDP without auto-clicking anything"
                  >
                    <Play className="w-3 h-3 mr-1" /> Direct RDP
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs font-bold"
                    onClick={() => sendStudioAction({ type: "show_desktop" })}
                    title="Return to Linux Desktop Home icons"
                  >
                    <Home className="w-3.5 h-3.5 mr-1 text-[#059669]" /> Desktop Home
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs font-bold text-[#D97706] border-[#FDE68A]"
                    onClick={() => sendStudioAction({ type: "disconnect_rdp" })}
                    title="Disconnect only active RDP window and stay on Linux Desktop"
                  >
                    <Power className="w-3.5 h-3.5 mr-1" /> Disconnect RDP
                  </Button>

                  <Button
                    size="sm"
                    className="h-8 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold"
                    onClick={handleCloseInteractiveRdp}
                  >
                    <Square className="w-3.5 h-3.5 mr-1 fill-current" /> Close Workspace
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Interactive Toolbar (Keyboard + Mouse + Record Controls) */}
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                aria-pressed={isDirectKeyboardOn}
                onClick={() => setIsDirectKeyboardOn((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded font-bold border transition ${
                  isDirectKeyboardOn
                    ? "bg-[#ECFDF5] text-[#059669] border-[#6EE7B7] dark:bg-[#064E3B]/50 dark:text-[#34D399]"
                    : "bg-[#F8FAFC] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                }`}
                title="When ON, click the screen and type directly with your physical keyboard"
              >
                <Keyboard className="w-3.5 h-3.5" />
                {isDirectKeyboardOn ? "Direct Keyboard: ON" : "Direct Keyboard: OFF"}
              </button>

              <button
                type="button"
                aria-pressed={isRecordMode}
                onClick={() => setIsRecordMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded font-bold border transition ${
                  isRecordMode
                    ? "bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5] dark:bg-[#450A0A] dark:text-[#FCA5A5]"
                    : "bg-[#F8FAFC] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${isRecordMode ? "animate-pulse" : ""}`} />
                {isRecordMode ? "Record Mode: ON" : "Record Mode: OFF"}
              </button>

              <div className="inline-flex rounded border border-[#CBD5E1] dark:border-[#334155] overflow-hidden">
                {(["auto", "click", "dblclick", "rightclick"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={clickKind === k}
                    onClick={() => setClickKind(k)}
                    className={`px-2 h-7 text-[11px] font-bold transition ${
                      clickKind === k
                        ? "bg-[#2563EB] text-white"
                        : "bg-white dark:bg-[#0F172A] text-[#475569] dark:text-[#CBD5E1]"
                    }`}
                  >
                    {k === "auto" ? "Auto (1x/2x)" : k === "click" ? "1x Click" : k === "dblclick" ? "2x Click" : "Right"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(["Return", "Tab", "Escape", "Ctrl+M", "Ctrl+A", "Alt+F4", "F1"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={!sessionId}
                  onClick={() => handleSendKeyToRdp(k)}
                  className="px-2 h-7 rounded border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] font-semibold text-[11px] hover:bg-[#E2E8F0] disabled:opacity-40"
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          {/* Type Text + Variable Pills Bar */}
          <div className="flex flex-wrap items-center gap-2 py-2.5 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <Keyboard className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
            <input
              type="text"
              value={typeInputValue}
              onChange={(e) => setTypeInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && sessionId) handleSendTextToRdp();
              }}
              placeholder="Optional: Type bulk text or click screen below to type directly with keyboard..."
              className="flex-1 min-w-[200px] h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
            />
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs font-bold"
              onClick={handleSendTextToRdp}
              disabled={!sessionId || !typeInputValue}
            >
              Send Text
            </Button>

            <div className="flex items-center gap-1 flex-wrap">
              {QUICK_VARIABLES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setTypeInputValue(v)}
                  className="px-1.5 py-0.5 rounded bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-[#1E40AF] text-[10px] font-mono font-semibold hover:opacity-80"
                  title="Insert dynamic variable"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* Status Bar cleanly ABOVE the viewport so Linux Taskbar is never covered */}
          <div className="mt-2.5 px-2.5 py-1 rounded bg-[#0F172A] text-[#E2E8F0] text-[11px] font-mono flex flex-wrap items-center justify-between gap-2">
            <span>
              {sessionId
                ? screenFocused && isDirectKeyboardOn
                  ? "⌨️ KEYBOARD LOCKED TO SCREEN — Type directly! (Single/Double/Right Click & Scroll work)"
                  : "🖱️ Click inside screen below to type & control (Desktop icons open with Double-Click)"
                : isReplaying
                ? `LIVE TEST REPLAY • ${replayStatusText}`
                : "Ready — Click 'Open Linux Desktop Home'"}
            </span>
            {cursorInfo && (
              <span className="text-[#38BDF8]">
                ({cursorInfo.x}, {cursorInfo.y}) {cursorInfo.kind}
              </span>
            )}
          </div>

          {/* 16:9 Live Remote Viewport (Focusable for Real Direct Keyboard Input) */}
          <div
            ref={viewportRef}
            tabIndex={0}
            onFocus={() => setScreenFocused(true)}
            onBlur={() => setScreenFocused(false)}
            onKeyDown={handleRemoteKeyDown}
            aria-label="Virtual Linux and RDP Desktop Screen — Click inside to control mouse and type directly"
            className={`mt-1.5 relative rounded-lg overflow-hidden bg-[#020617] border-2 outline-none aspect-video flex items-center justify-center transition ${
              screenFocused && sessionId ? "border-[#38BDF8]" : "border-[#1E293B]"
            }`}
          >
            {screenImage ? (
              <div className="relative w-full h-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imgRef}
                  src={screenImage}
                  alt="Live Linux Desktop & RDP screen"
                  draggable={false}
                  onMouseDown={handleScreenMouseDown}
                  onMouseUp={handleScreenMouseUp}
                  onClick={handleRemoteScreenClick}
                  onContextMenu={handleRemoteContextMenu}
                  onWheel={handleRemoteWheel}
                  className={`w-full h-full object-fill select-none ${
                    sessionId ? "cursor-crosshair" : "cursor-default"
                  }`}
                />
                {cursorInfo && (
                  <div
                    className="pointer-events-none absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-[#38BDF8] bg-[#38BDF8]/30 shadow"
                    style={{
                      left: `${(cursorInfo.x / 1360) * 100}%`,
                      top: `${(cursorInfo.y / 768) * 100}%`,
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="text-center px-6 py-10 max-w-md">
                <Home className="w-10 h-10 text-[#34D399] mx-auto mb-3 opacity-85" />
                <p className="text-sm font-bold text-[#F8FAFC]">
                  {isConnectingRdp || isReplaying
                    ? "Starting Virtual Linux Desktop / RDP Session..."
                    : "Click 'Open Linux Desktop Home' to open your Clean Linux Desktop"}
                </p>
                <p className="text-xs text-[#94A3B8] mt-1.5">
                  ZERO auto-clicks! Aapke Linux Desktop par aapki saari .rdp shortcuts aur files dikhengi — khud double-click karke RDP connect karein aur keyboard/mouse se kuchh bhi karein.
                </p>
              </div>
            )}
          </div>

          {/* Macro Helpers + Live Console */}
          <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 flex flex-col gap-2 p-3 rounded bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B]">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]">
                Quick Step Macros
              </h3>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" className="h-7 text-[11px] font-bold" onClick={() => addMacroStep("DATES")}>
                  <Calendar className="w-3 h-3 mr-1 text-[#2563EB]" /> + Dynamic Dates
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-[11px] font-bold" onClick={() => addMacroStep("POPUP")}>
                  <ShieldCheck className="w-3 h-3 mr-1 text-[#059669]" /> + Popup Confirm
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-[11px] font-bold" onClick={() => addMacroStep("SLEEP")}>
                  <Clock className="w-3 h-3 mr-1 text-[#D97706]" /> + Wait 2s
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-[11px] font-bold" onClick={() => addMacroStep("EMPTY")}>
                  <Plus className="w-3 h-3 mr-1" /> + Blank Step
                </Button>
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <input
                  type="text"
                  value={waitPromptText}
                  onChange={(e) => setWaitPromptText(e.target.value)}
                  placeholder="Text to wait for..."
                  className="flex-1 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
                />
                <Button size="sm" variant="outline" className="h-7 text-[11px] font-bold" onClick={() => addMacroStep("WAIT")}>
                  + Wait Text
                </Button>
              </div>
            </div>

            <div className="md:col-span-7 rounded bg-[#020617] border border-[#1E293B] p-2.5 flex flex-col">
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8] pb-1.5 border-b border-[#1E293B]">
                <span className="inline-flex items-center gap-1 font-bold text-[#E2E8F0]">
                  <Terminal className="w-3.5 h-3.5 text-[#38BDF8]" /> Live Session Logs
                </span>
                <span>{studioLogs.length} lines</span>
              </div>
              <div
                ref={logBoxRef}
                className="h-28 overflow-y-auto pt-1.5 font-mono text-[11px] text-[#CBD5E1] space-y-0.5"
              >
                {studioLogs.length === 0 ? (
                  <span className="text-[#64748B]">Waiting for session activity...</span>
                ) : (
                  studioLogs.map((line, i) => (
                    <div key={i} className="whitespace-pre-wrap break-words">
                      {line}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── LINUX DESKTOP FILES & .RDP SHORTCUTS MANAGER ── */}
        <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-[#D97706]" aria-hidden="true" />
              <h2 className="font-bold text-sm md:text-base">
                Linux Desktop Files &amp; .rdp Shortcuts (Decide What Stays on Desktop)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileUploadRef}
                type="file"
                onChange={handleUploadDesktopFile}
                className="hidden"
              />
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs font-bold"
                onClick={() => fileUploadRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5 mr-1" /> Upload File to Linux
              </Button>
            </div>
          </div>

          {/* Add New .rdp Shortcut */}
          <div className="p-2.5 mb-3 rounded bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="text-[11px] font-bold text-[#475569] dark:text-[#94A3B8] mb-2 flex items-center gap-1">
              <FilePlus className="w-3.5 h-3.5 text-[#2563EB]" /> Create New .rdp Shortcut on Linux Desktop:
            </div>
            <div className="grid grid-cols-12 gap-1.5">
              <input
                type="text"
                value={newRdpName}
                onChange={(e) => setNewRdpName(e.target.value)}
                placeholder="Shortcut Name (e.g. Dealer4)"
                className="col-span-6 sm:col-span-3 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
              />
              <input
                type="text"
                value={newRdpHost}
                onChange={(e) => setNewRdpHost(e.target.value)}
                placeholder="IP Address (e.g. 103.74.65.30)"
                className="col-span-6 sm:col-span-3 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
              />
              <input
                type="text"
                value={newRdpPort}
                onChange={(e) => setNewRdpPort(e.target.value)}
                placeholder="Port (3389)"
                className="col-span-4 sm:col-span-2 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
              />
              <input
                type="text"
                value={newRdpUser}
                onChange={(e) => setNewRdpUser(e.target.value)}
                placeholder="Username"
                className="col-span-8 sm:col-span-2 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
              />
              <Button
                size="sm"
                className="col-span-12 sm:col-span-2 h-7 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-bold"
                onClick={handleCreateRdpShortcut}
                disabled={isCreatingRdp}
              >
                {isCreatingRdp ? "Adding..." : "+ Add .rdp"}
              </Button>
            </div>
          </div>

          {/* Toggle Which Items Appear on Linux Desktop Home */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
            {[...desktopRdpFiles, ...desktopUserFiles].map((item) => (
              <div
                key={item.id}
                className="px-2.5 py-1.5 rounded border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-between gap-2 text-xs"
              >
                <label className="inline-flex items-center gap-2 min-w-0 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={item.pinnedOnDesktop}
                    onChange={() => handleToggleDesktopPin(item)}
                    className="accent-[#059669]"
                    title="Show or hide this icon on Linux Desktop Home"
                  />
                  <span className="truncate font-semibold" title={item.name}>
                    {item.kind === "rdp" ? "🖥️" : "📄"} {item.displayName}
                  </span>
                </label>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {item.kind === "rdp" && sessionId && (
                    <button
                      type="button"
                      onClick={() => sendStudioAction({ type: "launch_rdp", shortcut: item.name, serverId: item.serverId })}
                      className="px-1.5 py-0.5 rounded bg-[#2563EB] text-white text-[10px] font-bold hover:bg-[#1D4ED8]"
                      title="Open this RDP inside Linux screen"
                    >
                      Open
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteDesktopItem(item)}
                    className="p-1 text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#450A0A] rounded"
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── TEXT-TO-STEPS INSTRUCTION PARSER ── */}
        <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-[#7C3AED]" aria-hidden="true" />
              <h2 className="font-bold text-sm md:text-base">
                2. Plain Step-Wise Instructions Converter (0% AI)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs font-bold"
                onClick={() => handleParseInstructions(true)}
                disabled={isParsing}
              >
                Append Steps
              </Button>
              <Button
                size="sm"
                className="h-8 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold"
                onClick={() => handleParseInstructions(false)}
                disabled={isParsing}
              >
                <Wand2 className="w-3.5 h-3.5 mr-1" />
                {isParsing ? "Converting..." : "Convert Instructions -> Steps"}
              </Button>
            </div>
          </div>

          <label htmlFor="studio-instructions-box" className="block text-xs font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
            Likho step-by-step (ek line ya <code className="px-1 rounded bg-[#F1F5F9] dark:bg-[#1E293B]">-&gt;</code> se separated):
          </label>
          <textarea
            id="studio-instructions-box"
            rows={4}
            value={instructionText}
            onChange={(e) => setInstructionText(e.target.value)}
            className="w-full p-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#1E293B] text-xs font-mono"
            placeholder="1. Cost-Sheet par click karo&#10;2. ICM Register par click karo&#10;3. Wait PrintView&#10;4. Date From aur Date Upto bharo&#10;5. BND select karo&#10;6. E-Mail par click karo"
          />
        </div>
      </section>

      {/* ── RIGHT: STEP CARDS BUILDER + SAVED WORKFLOWS + RUN HISTORY ── */}
      <section
        className={`col-span-12 ${isExpandedScreen ? "" : "xl:col-span-5"} min-w-0 flex flex-col gap-4`}
        aria-label="Step Builder and Saved Workflows"
      >
        {/* Step Builder & Save Card */}
        <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow p-3 md:p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <h2 className="font-bold text-sm md:text-base">
              3. Workflow Steps Builder ({steps.length})
            </h2>
            {editingId && (
              <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={handleResetBuilder}>
                + New Blank Workflow
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 mb-3">
            <div className="md:col-span-7">
              <label htmlFor="wf-label" className="block text-[11px] font-bold mb-1">
                Workflow Name *
              </label>
              <input
                id="wf-label"
                type="text"
                value={wfLabel}
                onChange={(e) => setWfLabel(e.target.value)}
                placeholder="e.g. Delivery Register DMS Mail"
                className="w-full h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold"
              />
            </div>

            <div className="md:col-span-5">
              <span className="block text-[11px] font-bold mb-1">Badge Color</span>
              <div className="flex items-center gap-1.5 h-8">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Select color ${c}`}
                    onClick={() => setWfColor(c)}
                    className={`w-5 h-5 rounded-full border-2 transition ${
                      wfColor === c ? "border-[#0F172A] dark:border-white scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="md:col-span-12">
              <label htmlFor="wf-desc" className="block text-[11px] font-bold mb-1">
                Description (Optional)
              </label>
              <input
                id="wf-desc"
                type="text"
                value={wfDesc}
                onChange={(e) => setWfDesc(e.target.value)}
                placeholder="Short note about which report or dealer process this runs"
                className="w-full h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
              />
            </div>

            <div className="md:col-span-12 flex items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#059669]"
                />
                Enable for Background Scheduler
              </label>
            </div>
          </div>

          {/* Step Cards List */}
          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {steps.length === 0 ? (
              <div className="p-6 text-center rounded border border-dashed border-[#CBD5E1] dark:border-[#334155] text-xs text-[#64748B]">
                No steps yet. Click on the Interactive RDP screen with Record Mode ON, or convert plain text instructions!
              </div>
            ) : (
              steps.map((st, idx) => (
                <div
                  key={st.id}
                  className="p-2.5 rounded border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex-shrink-0">
                        {idx + 1}
                      </span>
                      <select
                        value={st.type}
                        onChange={(e) => updateStepField(idx, { type: e.target.value as StepType })}
                        className="h-7 px-1.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px] font-bold"
                      >
                        {STEP_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move step up"
                        className="p-1 rounded hover:bg-[#E2E8F0] dark:hover:bg-[#1E293B] disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        disabled={idx === steps.length - 1}
                        aria-label="Move step down"
                        className="p-1 rounded hover:bg-[#E2E8F0] dark:hover:bg-[#1E293B] disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(idx)}
                        aria-label="Delete step"
                        className="p-1 rounded text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#450A0A]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-1.5">
                    {(st.type === "CLICK_TEXT" ||
                      st.type === "DOUBLE_CLICK_TEXT" ||
                      st.type === "WAIT_FOR_TEXT" ||
                      st.type === "POPUP_CONFIRM") && (
                      <>
                        <input
                          type="text"
                          value={st.text || ""}
                          onChange={(e) => updateStepField(idx, { text: e.target.value, label: `${st.type}: ${e.target.value}` })}
                          placeholder="Target OCR text (e.g. Cost-Sheet)"
                          className="col-span-7 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
                        />
                        <select
                          value={st.region || "full"}
                          onChange={(e) => updateStepField(idx, { region: e.target.value as any })}
                          className="col-span-5 h-7 px-1.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
                        >
                          <option value="full">Full Screen</option>
                          <option value="sidebar">Right Sidebar</option>
                          <option value="menubar">Top Menu Bar</option>
                          <option value="dialog">Center Dialog</option>
                        </select>
                      </>
                    )}

                    {st.type === "TYPE_TEXT" && (
                      <input
                        type="text"
                        value={st.value || ""}
                        onChange={(e) => updateStepField(idx, { value: e.target.value, label: `Type "${e.target.value}"` })}
                        placeholder="Text or {{DATE_FROM}}"
                        className="col-span-12 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
                      />
                    )}

                    {st.type === "PRESS_KEY" && (
                      <input
                        type="text"
                        value={st.key || ""}
                        onChange={(e) => updateStepField(idx, { key: e.target.value, label: `Press "${e.target.value}"` })}
                        placeholder="Key combo (Return, Control_L+m, Escape)"
                        className="col-span-12 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
                      />
                    )}

                    {st.type === "SLEEP" && (
                      <input
                        type="number"
                        value={st.waitMs || 2000}
                        onChange={(e) => updateStepField(idx, { waitMs: Number(e.target.value), label: `Wait ${e.target.value}ms` })}
                        placeholder="Wait ms"
                        className="col-span-6 h-7 px-2 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[11px]"
                      />
                    )}

                    {(st.x !== undefined ||
                      st.y !== undefined ||
                      st.type === "CLICK_COORD" ||
                      st.type === "DOUBLE_CLICK_COORD" ||
                      st.type === "RIGHT_CLICK_COORD") && (
                      <div className="col-span-6 flex items-center gap-1">
                        <span className="text-[10px] text-[#64748B]">Fallback XY:</span>
                        <input
                          type="number"
                          value={st.x ?? 0}
                          onChange={(e) => updateStepField(idx, { x: Number(e.target.value) })}
                          className="w-14 h-6 px-1 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[10px]"
                        />
                        <input
                          type="number"
                          value={st.y ?? 0}
                          onChange={(e) => updateStepField(idx, { y: Number(e.target.value) })}
                          className="w-14 h-6 px-1 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[10px]"
                        />
                      </div>
                    )}

                    <label className="col-span-6 inline-flex items-center gap-1 text-[10px] font-semibold text-[#D97706] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(st.stopOnDryRun)}
                        onChange={(e) => updateStepField(idx, { stopOnDryRun: e.target.checked })}
                        className="accent-[#D97706]"
                      />
                      Stop before this on Dry-Run
                    </label>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Save / Dry-Run / Live Replay Actions */}
          <div className="mt-3 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              className="h-8 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold flex-1"
              onClick={handleSaveWorkflow}
              disabled={isSaving || steps.length === 0}
            >
              <Save className="w-3.5 h-3.5 mr-1" />
              {isSaving ? "Saving..." : editingId ? "Update Workflow" : "Save Workflow"}
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs font-bold border-[#F59E0B] text-[#B45309] dark:text-[#FBBF24]"
              onClick={() => handleRunWorkflowReplay(undefined, true)}
              disabled={isReplaying || steps.length === 0}
              title="Runs all navigation steps safely and stops before E-Mail/OK"
            >
              <FlaskConical className="w-3.5 h-3.5 mr-1" />
              Dry-Run Test
            </Button>

            <Button
              size="sm"
              className="h-8 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold"
              onClick={() => handleRunWorkflowReplay(undefined, false)}
              disabled={isReplaying || steps.length === 0}
            >
              <Play className="w-3.5 h-3.5 mr-1" />
              Live Test
            </Button>
          </div>
        </div>

        {/* ── SAVED WORKFLOWS ── */}
        <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow p-4">
          <h2 className="font-bold text-sm md:text-base pb-2 mb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            4. Saved Custom Workflows ({workflows.length})
          </h2>

          {workflows.length === 0 ? (
            <p className="text-xs text-[#64748B]">No custom workflows saved yet.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {workflows.map((wf) => (
                <div
                  key={wf.id}
                  className="p-2.5 rounded border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0B1120]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: wf.color || "#2563EB" }} />
                      <span className="font-bold text-xs truncate">{wf.label}</span>
                      {wf.is_verified && (
                        <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#059669] text-[10px] font-bold">
                          Verified
                        </span>
                      )}
                      {!wf.is_active && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#64748B] text-[10px] font-bold">
                          Paused
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {wf.steps?.length || 0} steps • Last: {wf.last_run_status || "Never"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px] font-bold"
                      onClick={() => handleLoadWorkflowIntoBuilder(wf)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px] font-bold text-[#2563EB]"
                      onClick={() => handleRunWorkflowReplay(wf.id, false)}
                      disabled={isReplaying}
                    >
                      <Play className="w-3 h-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px] text-[#DC2626]"
                      onClick={() => handleDeleteWorkflow(wf.id)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── AUDIT RUN HISTORY (SCHEDULER + TEST) ── */}
        <div className="rounded-lg bg-white dark:bg-[#0F172A] border border-borderColor dark:border-[#1E293B] shadow p-4">
          <div className="flex items-center gap-2 pb-2 mb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <History className="w-4 h-4 text-[#059669]" aria-hidden="true" />
            <h2 className="font-bold text-sm md:text-base">
              5. Scheduler &amp; Test Audit History (Screenshots)
            </h2>
          </div>

          {runs.length === 0 ? (
            <p className="text-xs text-[#64748B]">No runs recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {runs.map((r) => (
                <div
                  key={r.run_id}
                  className="p-2.5 rounded border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {r.status === "SUCCESS" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] flex-shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-[#DC2626] flex-shrink-0" />
                      )}
                      <span className="font-bold truncate">{r.workflow_label || r.process_key}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-bold">
                        {r.trigger_source}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {r.server_name} • {r.duration_ms ? `${Math.round(r.duration_ms / 1000)}s` : "-"} •{" "}
                      {r.started_at ? new Date(r.started_at).toLocaleString() : ""}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px] font-bold flex-shrink-0"
                    onClick={() => {
                      setPreviewRun(r);
                      const firstShot = r.step_results?.find((sr) => sr.screenshot)?.screenshot || null;
                      setPreviewImageUrl(firstShot ? `${baseUrl}/api/rpa/screenshots/${encodeURIComponent(firstShot)}` : null);
                    }}
                  >
                    <Eye className="w-3 h-3 mr-1" /> Steps
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── RUN AUDIT DETAILS & STEP SCREENSHOTS DIALOG ── */}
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
                  onClick={() =>
                    setPreviewImageUrl(
                      sr.screenshot ? `${baseUrl}/api/rpa/screenshots/${encodeURIComponent(sr.screenshot)}` : null
                    )
                  }
                  className="w-full text-left p-2 rounded border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-[#EFF6FF] dark:hover:bg-[#1E293B] text-xs"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      #{sr.index} {sr.label}
                    </span>
                    <span className={sr.status === "FAILED" ? "text-[#DC2626]" : "text-[#059669]"}>
                      {sr.status}
                    </span>
                  </div>
                  {sr.detail && <p className="text-[11px] text-[#64748B] mt-0.5">{sr.detail}</p>}
                </button>
              ))}
            </div>

            <div className="md:col-span-7 rounded bg-[#020617] border border-[#1E293B] p-2 flex items-center justify-center min-h-[260px]">
              {previewImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewImageUrl} alt="Step execution screenshot" className="max-w-full max-h-[55vh] rounded" />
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
