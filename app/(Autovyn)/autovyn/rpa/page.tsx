"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import Swal from "sweetalert2";
import { Button } from "@/components/ui/button";
import DataTable from "@/components/Templates/servicetable";
import HashloaderComponent from "@/components/Templates/hashloader";
import { useCurrentUser } from "@/app/hooks/use-current-user";
import Ainput from "@/components/atoms/Input";
import SelectSearch from "@/components/atoms/Select";
import Acheckbox from "@/components/atoms/Checkbox";
import MediumTitle from "@/components/atoms/MediumTitle";
import SmallTitle from "@/components/atoms/smallTitle";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Server,
  Key,
  Play,
  Mail,
  Download,
  Trash2,
  Edit2,
  CheckCircle2,
  XCircle,
  Zap,
  ShieldCheck,
  Eye,
  EyeOff,
  Plus,
  Database,
  Power,
  RefreshCw,
  Clock,
  Monitor,
  Maximize2,
  Minimize2,
  X,
  Terminal,
  Copy,
  Check,
  RotateCcw,
  AlertCircle,
  Radio,
  FileSpreadsheet,
  Wand2,
} from "lucide-react";

function showSideAlert(message: string, type: "success" | "error" | "warning" | "info") {
  const Toast = Swal.mixin({
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: 4500,
    timerProgressBar: true,
    customClass: {
      container: "side-alert-container",
      popup: `side-alert-${type}`,
      title: "side-alert-title",
      icon: "side-alert-icon",
    },
  });

  Toast.fire({
    icon: type,
    title: message,
  });
}

interface EmailProcessDef {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
}

const DEFAULT_EMAIL_PROCESS_CATALOG: EmailProcessDef[] = [
  {
    id: "ICM_DELV_DATE",
    label: "Mail 1: ICM Register (Delv.Date)",
    shortLabel: "Delv.Date",
    description: "Multi-Location (Ctrl+M) -> Module Integration -> Pre-Sales -> ICM Register -> Delv.Date -> E-Mail",
    color: "#2563EB",
  },
  {
    id: "ICM_BND",
    label: "Mail 2: Cost-Sheet ICM (BND)",
    shortLabel: "BND",
    description: "Right Sidebar -> Cost-Sheet (ICM) -> ICM Register -> BND -> E-Mail",
    color: "#7C3AED",
  },
];

interface ServerRecord {
  id: number;
  server_name: string;
  shortcut_name: string;
  server_ip?: string;
  rdp_username?: string;
  rdp_password?: string;
  app_username?: string;
  app_password?: string;
  submit_action?: string;
  date_range_mode?: string;
  execution_order?: number;
  is_active?: boolean | number;
  is_dms_active?: boolean | number;
  is_email_active?: boolean | number;
  is_merge_active?: boolean | number;
  email_processes?: string[];
  last_run_at?: string;
  last_run_status?: string;
  last_error_log?: string;
}

export default function RpaMasterHubPage() {
  const user = useCurrentUser();
  const compCode = user?.Comp_Code || "devteam";
  const baseUrl = process.env.NEXT_PUBLIC_URL || "http://localhost:5000";

  const [isLoading, setIsLoading] = useState(false);
  const [servers, setServers] = useState<ServerRecord[]>([]);

  // Modal & Editing state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form State initialized blank so user can enter fresh data
  const [formData, setFormData] = useState({
    server_name: "",
    shortcut_name: "",
    server_ip: "",
    rdp_username: "",
    rdp_password: "",
    app_username: "",
    app_password: "",
    submit_action: "email",
    date_range_mode: "month_till_date",
    execution_order: 1,
    is_active: true,
    is_dms_active: false,
    is_email_active: true,
    is_merge_active: false,
    email_processes: ["ICM_DELV_DATE", "ICM_BND"] as string[],
  });

  // Password visibility states
  const [showRdpPass, setShowRdpPass] = useState(false);
  const [showAppPass, setShowAppPass] = useState(false);

  // Scheduler execution parameters state (starts empty)
  const [schedulerParams, setSchedulerParams] = useState({
    dmsShortcut: "",
    emailShortcut: "",
    emailDateFrom: "",
    emailDateUpto: "",
    attDateFrom: "",
    attDateTo: "",
  });

  // Loading indicator for row-level process toggle
  const [togglingServerProcess, setTogglingServerProcess] = useState<{ id: number; process: "dms" | "email" | "merge" } | null>(null);
  const [togglingEmailProcess, setTogglingEmailProcess] = useState<{ id: number; processId: string } | null>(null);
  const [emailProcessCatalog, setEmailProcessCatalog] = useState<EmailProcessDef[]>(DEFAULT_EMAIL_PROCESS_CATALOG);

  // Last execution output / feedback
  const [lastResult, setLastResult] = useState<any>(null);

  // Unified Live Stream Modal State (supports DMS, Email Dispatch & Suwalka Merge Excel)
  const [liveStreamMode, setLiveStreamMode] = useState<"dms" | "email" | "merge">("dms");
  const [liveStreamTarget, setLiveStreamTarget] = useState<string>("");
  const [isDmsModalOpen, setIsDmsModalOpen] = useState(false);
  const [isDmsRunning, setIsDmsRunning] = useState(false);
  const [dmsStep, setDmsStep] = useState<number>(0);
  const [dmsStepTitle, setDmsStepTitle] = useState<string>("");
  const [dmsStepDetail, setDmsStepDetail] = useState<string>("");
  const [dmsLogs, setDmsLogs] = useState<string[]>([]);
  const [dmsCompleted, setDmsCompleted] = useState<boolean>(false);
  const [dmsError, setDmsError] = useState<string | null>(null);
  const [dmsElapsed, setDmsElapsed] = useState<number>(0);
  const [dmsFullscreen, setDmsFullscreen] = useState<boolean>(false);
  const [dmsActiveServer, setDmsActiveServer] = useState<string>("");
  const [dmsActiveIp, setDmsActiveIp] = useState<string>("");
  const [dmsServerQueue, setDmsServerQueue] = useState<Array<{ id: any; server_name: string; shortcut_name: string; server_ip?: string }>>([]);
  const [dmsServerProgress, setDmsServerProgress] = useState<{ index: number; total: number }>({ index: 1, total: 1 });
  const [dmsScreenSrc, setDmsScreenSrc] = useState<string | null>(null);
  const [liveCursor, setLiveCursor] = useState<{
    x: number;
    y: number;
    kind: string;
    at: number;
    seq: number;
  } | null>(null);
  const [cursorNow, setCursorNow] = useState<number>(0);
  const [isCopiedLog, setIsCopiedLog] = useState<boolean>(false);
  const [showScreenView, setShowScreenView] = useState<boolean>(true);
  const dmsEventSourceRef = React.useRef<EventSource | null>(null);
  const dmsTimerRef = React.useRef<any>(null);
  const dmsScreenPollRef = React.useRef<any>(null);
  const dmsStreamEndedRef = React.useRef<boolean>(false);
  const lastSseFrameAtRef = React.useRef<number>(0);
  const logTerminalRef = React.useRef<HTMLDivElement | null>(null);

  const cleanupDmsStream = () => {
    if (dmsEventSourceRef.current) {
      dmsEventSourceRef.current.close();
      dmsEventSourceRef.current = null;
    }
    if (dmsTimerRef.current) {
      clearInterval(dmsTimerRef.current);
      dmsTimerRef.current = null;
    }
    if (dmsScreenPollRef.current) {
      clearInterval(dmsScreenPollRef.current);
      dmsScreenPollRef.current = null;
    }
    setIsDmsRunning(false);
  };

  const pollLatestScreenFrame = () => {
    // Skip HTTP fallback polling while SSE live frames are arriving directly
    if (Date.now() - lastSseFrameAtRef.current < 3000) return;
    const url = `${baseUrl}/api/rpa/dms/latest-screen?t=${Date.now()}`;
    const img = new window.Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && Date.now() - lastSseFrameAtRef.current >= 3000) {
        setDmsScreenSrc(url);
      }
    };
    img.onerror = () => {};
    img.src = url;
  };

  const toRpaShortDate = (val?: string) => {
    if (!val) return "";
    const s = String(val).trim();
    if (/^\d{2}\/\d{2}\/\d{2}$/.test(s)) return s;
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return `${iso[3]}/${iso[2]}/${iso[1].slice(-2)}`;
    return s;
  };

  const handleLaunchLiveStream = (mode: "dms" | "email" | "merge", overrideShortcut?: string) => {
    const isMergeMode = mode === "merge";
    const isEmailMode = mode === "email";
    const modeLabel = isMergeMode ? "Merge Excel" : isEmailMode ? "Email" : "DMS";
    const defaultAll = isMergeMode
      ? "ALL_ACTIVE_MERGE_SERVERS"
      : isEmailMode
      ? "ALL_ACTIVE_EMAIL_SERVERS"
      : "ALL_ACTIVE_DMS_SERVERS";
    const requestedTarget =
      overrideShortcut ||
      (isMergeMode
        ? /suwalka|outstanding/i.test(schedulerParams.emailShortcut || "")
          ? schedulerParams.emailShortcut
          : ""
        : isEmailMode
        ? schedulerParams.emailShortcut
        : schedulerParams.dmsShortcut) ||
      defaultAll;
    const activeCount = servers.filter((s) =>
      isMergeMode
        ? Boolean(s.is_active) && Boolean(s.is_merge_active)
        : Boolean(s.is_active) && (isEmailMode ? Boolean(s.is_email_active) : Boolean(s.is_dms_active))
    ).length;

    cleanupDmsStream();
    dmsStreamEndedRef.current = false;
    lastSseFrameAtRef.current = 0;

    setLiveStreamMode(mode);
    setLiveStreamTarget(requestedTarget);
    setDmsActiveServer(
      requestedTarget === defaultAll
        ? `All Active ${modeLabel} (${activeCount})`
        : requestedTarget
    );
    setDmsActiveIp("");
    setDmsServerQueue([]);
    setDmsServerProgress({
      index: 1,
      total: requestedTarget === defaultAll ? Math.max(1, activeCount) : 1,
    });
    setIsDmsModalOpen(true);
    setIsDmsRunning(true);
    setDmsCompleted(false);
    setDmsError(null);
    setDmsStep(1);
    setDmsStepTitle(
      isMergeMode ? "RDP & Accounts Login" : isEmailMode ? "RDP & ERP Launch" : "RDP & Session Init"
    );
    setDmsStepDetail(
      isMergeMode
        ? "Connecting RemoteApp, logging into Accounts Module & cleaning Downloads folder..."
        : isEmailMode
        ? "Connecting to FreeRDP & launching Gateway of Software..."
        : "Connecting to FreeRDP session & preparing Xvfb display..."
    );
    setDmsLogs([
      `⚡ [LIVE STREAM] Initializing live ${
        isMergeMode ? "Suwalka 5-Sheet Merge Excel" : isEmailMode ? "Email 2-Mail" : "DMS"
      } pipeline for: ${
        requestedTarget === defaultAll
          ? `All Active ${modeLabel} Servers (${activeCount})`
          : requestedTarget
      }`,
    ]);
    setDmsElapsed(0);
    setDmsScreenSrc(null);
    setLiveCursor(null);

    dmsTimerRef.current = setInterval(() => {
      setDmsElapsed((prev) => prev + 1);
      setCursorNow(Date.now());
    }, 1000);

    // Light fallback check every 800ms only if SSE frames haven't pushed yet
    dmsScreenPollRef.current = setInterval(pollLatestScreenFrame, 800);

    const df = toRpaShortDate(schedulerParams.emailDateFrom);
    const du = toRpaShortDate(schedulerParams.emailDateUpto);
    const streamUrl = isMergeMode
      ? `${baseUrl}/api/rpa/vynfinance-merge/live-stream?shortcut=${encodeURIComponent(requestedTarget)}&compcode=${encodeURIComponent(compCode)}${
          df ? `&dateFrom=${encodeURIComponent(df)}` : ""
        }${du ? `&dateUpto=${encodeURIComponent(du)}` : ""}`
      : isEmailMode
      ? `${baseUrl}/api/rpa/vynfinance-email/live-stream?shortcut=${encodeURIComponent(requestedTarget)}&compcode=${encodeURIComponent(compCode)}${
          df ? `&dateFrom=${encodeURIComponent(df)}` : ""
        }${du ? `&dateUpto=${encodeURIComponent(du)}` : ""}`
      : `${baseUrl}/api/rpa/dms/live-stream?shortcut=${encodeURIComponent(requestedTarget)}&compcode=${encodeURIComponent(compCode)}`;
    const es = new EventSource(streamUrl);
    dmsEventSourceRef.current = es;

    es.onopen = () => {
      setDmsLogs((prev) => [...prev, "✅ [LIVE STREAM] Connected to backend SSE stream."]);
    };

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const evtType = data.type;

        if (evtType === "cursor" && data.cursor) {
          setLiveCursor(data.cursor);
          setCursorNow(Date.now());
          return;
        }

        if (evtType === "frame" && data.image) {
          lastSseFrameAtRef.current = Date.now();
          setDmsScreenSrc(data.image);
          if (data.cursor && data.cursor.at) {
            setLiveCursor((prev) =>
              !prev || (data.cursor.seq || 0) >= (prev.seq || 0) ? data.cursor : prev
            );
          }
          return;
        }

        if (evtType === "server") {
          const srvLabel = data.shortcut || data.serverName || `${modeLabel} Server`;
          setDmsActiveServer(srvLabel);
          setDmsActiveIp(data.serverIp || "");
          if (Array.isArray(data.servers)) setDmsServerQueue(data.servers);
          setDmsServerProgress({
            index: data.serverIndex || 1,
            total: data.totalServers || 1,
          });
          // If email batch hits a Suwalka server, switch modal stepper automatically to 5-Sheet Merge view
          if (/suwalka|outstanding/i.test(srvLabel) && mode !== "dms") {
            setLiveStreamMode("merge");
          }
          // Clear previous server's screenshot immediately so next server IP connection is clearly visible
          lastSseFrameAtRef.current = 0;
          setDmsScreenSrc(null);
          setLiveCursor(null);
          setDmsStep(1);
          setDmsStepTitle(
            isMergeMode ? "RDP & Accounts Login" : isEmailMode ? "RDP & ERP Launch" : "RDP & Session Init"
          );
          setDmsStepDetail(
            `Connecting Server ${data.serverIndex || 1}/${data.totalServers || 1}: ${data.serverName || data.shortcut}${
              data.serverIp ? ` (${data.serverIp})` : ""
            }`
          );
          return;
        }

        if (evtType === "log" || (!evtType && (data.log || data.message))) {
          const line = data.message || data.log;
          if (line) {
            setDmsLogs((prev) => [...prev.slice(-600), line]);
          }
          if (data.step) setDmsStep((prev) => Math.max(prev, data.step));
          if (data.title) setDmsStepTitle(data.title);
          if (data.detail) setDmsStepDetail(data.detail);
        } else if (evtType === "step") {
          if (data.reset) {
            setDmsStep(data.step || 1);
          } else if (data.step) {
            setDmsStep((prev) => Math.max(prev, data.step));
          }
          if (data.title) setDmsStepTitle(data.title);
          if (data.detail) setDmsStepDetail(data.detail);
        } else if (evtType === "complete" || (data.completed && data.success !== false)) {
          dmsStreamEndedRef.current = true;
          setDmsCompleted(true);
          setDmsStep(4);
          setDmsStepTitle(
            isMergeMode
              ? "5-Sheet Excel Merge & Email Dispatched Successfully!"
              : isEmailMode
              ? "Email Dispatch Automation Completed Successfully!"
              : "DMS Sync Automation Completed Successfully!"
          );
          setDmsStepDetail(
            data.message ||
              (isMergeMode
                ? "All 5 Suwalka Excel sheets merged and emailed."
                : isEmailMode
                ? "All active Email servers dispatched."
                : "All active DMS databases synced.")
          );
          setDmsLogs((prev) => [
            ...prev,
            `🎉 [COMPLETED] ${
              data.message ||
              `${isMergeMode ? "Suwalka 5-Sheet Merge Excel" : isEmailMode ? "Email Dispatch" : "DMS Sync"} Automation Completed!`
            }`,
          ]);
          cleanupDmsStream();
          fetchServers();
        } else if (evtType === "error" || (data.completed && data.success === false)) {
          dmsStreamEndedRef.current = true;
          const errMsg = data.message || data.error || `An error occurred during ${modeLabel} stream.`;
          setDmsError(errMsg);
          setDmsLogs((prev) => [...prev, `❌ [ERROR] ${errMsg}`]);
          cleanupDmsStream();
          fetchServers();
        }
      } catch (e) {
        if (event.data) {
          setDmsLogs((prev) => [...prev.slice(-600), event.data]);
        }
      }
    };

    es.onerror = () => {
      if (!dmsStreamEndedRef.current) {
        setDmsLogs((prev) => [...prev, "⚠️ [STREAM] SSE connection closed or interrupted."]);
      }
      cleanupDmsStream();
    };
  };

  const handleLaunchDmsStream = (overrideShortcut?: string) => {
    handleLaunchLiveStream("dms", overrideShortcut);
  };

  useEffect(() => {
    if (logTerminalRef.current) {
      logTerminalRef.current.scrollTop = logTerminalRef.current.scrollHeight;
    }
  }, [dmsLogs]);

  useEffect(() => {
    return () => {
      cleanupDmsStream();
    };
  }, []);

  const handleCopyLogs = () => {
    navigator.clipboard.writeText(dmsLogs.join("\n"));
    setIsCopiedLog(true);
    setTimeout(() => setIsCopiedLog(false), 2000);
  };

  const formatElapsed = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleInputChange = (name: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSchedulerChange = (name: string, value: any) => {
    setSchedulerParams((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Fetch servers from database
  const fetchServers = async () => {
    try {
      const res = await axios.get(`${baseUrl}/api/rpa/vynfinance/servers`, {
        headers: { compcode: compCode },
        params: { compcode: compCode },
      });
      if (res.data?.success) {
        setServers(res.data.servers || []);
      }
    } catch (err: any) {
      console.warn("Error fetching servers:", err.message);
    }
  };

  const fetchEmailProcessCatalog = async () => {
    try {
      const res = await axios.get(`${baseUrl}/api/rpa/vynfinance/email-processes`, {
        headers: { compcode: compCode },
        params: { compcode: compCode },
      });
      if (res.data?.success && Array.isArray(res.data.processes) && res.data.processes.length > 0) {
        setEmailProcessCatalog(res.data.processes);
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchServers();
    fetchEmailProcessCatalog();
  }, [compCode]);

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setFormData({
      server_name: "",
      shortcut_name: "",
      server_ip: "",
      rdp_username: "",
      rdp_password: "",
      app_username: "",
      app_password: "",
      submit_action: "email",
      date_range_mode: "month_till_date",
      execution_order: 1,
      is_active: true,
      is_dms_active: false,
      is_email_active: true,
      is_merge_active: false,
      email_processes: emailProcessCatalog.map((p) => p.id),
    });
    setShowRdpPass(false);
    setShowAppPass(false);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleEdit = (srv: ServerRecord) => {
    setIsEditing(true);
    setEditingId(srv.id);
    setFormData({
      server_name: srv.server_name || "",
      shortcut_name: srv.shortcut_name || "",
      server_ip: srv.server_ip || "",
      rdp_username: srv.rdp_username || "",
      rdp_password: srv.rdp_password || "",
      app_username: srv.app_username || "",
      app_password: srv.app_password || "",
      submit_action: srv.submit_action || "email",
      date_range_mode: srv.date_range_mode || "month_till_date",
      execution_order: srv.execution_order || 1,
      is_active: Boolean(srv.is_active),
      is_dms_active: Boolean(srv.is_dms_active),
      is_email_active: Boolean(srv.is_email_active),
      is_merge_active: Boolean(srv.is_merge_active),
      email_processes: Array.isArray(srv.email_processes)
        ? srv.email_processes
        : srv.is_email_active
        ? emailProcessCatalog.map((p) => p.id)
        : [],
    });
    setShowRdpPass(false);
    setShowAppPass(false);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.server_name.trim() || !formData.shortcut_name.trim()) {
      showSideAlert("Server Name and Shortcut File Name are required.", "warning");
      return;
    }

    // Check duplicate IP validation
    const trimmedIp = formData.server_ip?.trim();
    if (trimmedIp) {
      const isDuplicate = servers.some(
        (s) => s.server_ip?.trim().toLowerCase() === trimmedIp.toLowerCase() && s.id !== editingId
      );
      if (isDuplicate) {
        showSideAlert(`Server with IP '${trimmedIp}' already exists. Same IP cannot be created!`, "warning");
        return;
      }
    }

    setIsLoading(true);
    try {
      const payload = {
        server_name: formData.server_name.trim(),
        shortcut_name: formData.shortcut_name.trim(),
        server_ip: formData.server_ip.trim(),
        rdp_username: formData.rdp_username.trim(),
        rdp_password: formData.rdp_password.trim(),
        app_username: formData.app_username.trim(),
        app_password: formData.app_password.trim(),
        submit_action: formData.submit_action,
        date_range_mode: formData.date_range_mode,
        execution_order: formData.execution_order,
        is_active: formData.is_active ? 1 : 0,
        is_dms_active: formData.is_dms_active ? 1 : 0,
        is_email_active: formData.is_email_active ? 1 : 0,
        is_merge_active: formData.is_merge_active ? 1 : 0,
        email_processes: Array.isArray(formData.email_processes) ? formData.email_processes : [],
      };

      if (isEditing && editingId) {
        await axios.put(`${baseUrl}/api/rpa/vynfinance/servers/${editingId}`, payload, {
          headers: { compcode: compCode },
        });
        showSideAlert("Server credentials updated successfully!", "success");
      } else {
        await axios.post(`${baseUrl}/api/rpa/vynfinance/servers`, payload, {
          headers: { compcode: compCode },
        });
        showSideAlert("Server credentials saved to Vault successfully!", "success");
      }

      await fetchServers();
      setIsModalOpen(false);
      resetForm();
    } catch (err: any) {
      showSideAlert(err.response?.data?.error || err.message || "Failed to save server", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    const confirm = await Swal.fire({
      title: "Delete Server?",
      text: `Are you sure you want to remove Server #${id}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#d33",
    });

    if (confirm.isConfirmed) {
      setIsLoading(true);
      try {
        await axios.delete(`${baseUrl}/api/rpa/vynfinance/servers/${id}`, {
          headers: { compcode: compCode },
        });
        showSideAlert("Server configuration removed.", "success");
        await fetchServers();
        if (editingId === id) resetForm();
      } catch (err: any) {
        showSideAlert(err.message, "error");
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Toggle overall Server Active / Inactive
  const handleToggle = async (id: number) => {
    setIsLoading(true);
    try {
      await axios.post(`${baseUrl}/api/rpa/vynfinance/servers/${id}/toggle`, {}, {
        headers: { compcode: compCode },
      });
      showSideAlert("Server status toggled.", "success");
      await fetchServers();
    } catch (err: any) {
      showSideAlert(err.message, "error");
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle individual process (DMS Sync, Email Dispatch or Merge Excel) for a specific server row
  const handleToggleServerProcess = async (id: number, process: "dms" | "email" | "merge") => {
    setTogglingServerProcess({ id, process });
    try {
      // Optimistic update
      setServers((prev) =>
        prev.map((s) => {
          if (s.id === id) {
            const flagKey = process === "dms" ? "is_dms_active" : process === "merge" ? "is_merge_active" : "is_email_active";
            return {
              ...s,
              [flagKey]: !Boolean(s[flagKey]),
            };
          }
          return s;
        })
      );

      await axios.post(
        `${baseUrl}/api/rpa/vynfinance/servers/${id}/toggle-process`,
        { process },
        { headers: { compcode: compCode } }
      );
      showSideAlert(`${process.toUpperCase()} process toggled successfully.`, "success");
      await fetchServers();
    } catch (err: any) {
      showSideAlert(err.response?.data?.error || err.message || "Failed to toggle process", "error");
      await fetchServers();
    } finally {
      setTogglingServerProcess(null);
    }
  };

  // Toggle individual Email Sub-Process checkbox (Delv.Date, BND, or future processes) for a specific server row
  const handleToggleEmailProcess = async (id: number, processId: string) => {
    setTogglingEmailProcess({ id, processId });
    try {
      setServers((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const cur = Array.isArray(s.email_processes) ? [...s.email_processes] : [];
          const idx = cur.indexOf(processId);
          if (idx >= 0) cur.splice(idx, 1);
          else cur.push(processId);
          return { ...s, email_processes: cur };
        })
      );

      const res = await axios.post(
        `${baseUrl}/api/rpa/vynfinance/servers/${id}/toggle-email-process`,
        { processId },
        { headers: { compcode: compCode } }
      );
      if (res.data?.success && Array.isArray(res.data.email_processes)) {
        setServers((prev) =>
          prev.map((s) => (s.id === id ? { ...s, email_processes: res.data.email_processes } : s))
        );
      }
      showSideAlert(`Email process '${processId}' updated.`, "success");
    } catch (err: any) {
      showSideAlert(err.response?.data?.error || err.message || "Failed to toggle email process", "error");
      await fetchServers();
    } finally {
      setTogglingEmailProcess(null);
    }
  };

  // Execution Handlers
  const handleRunDms = async (overrideShortcut?: string) => {
    handleLaunchDmsStream(overrideShortcut);
  };

  const handleRunEmail = async (overrideShortcut?: string) => {
    const chosen = overrideShortcut || schedulerParams.emailShortcut || "";
    if (chosen && /suwalka|outstanding/i.test(chosen)) {
      handleLaunchLiveStream("merge", chosen);
      return;
    }
    handleLaunchLiveStream("email", overrideShortcut);
  };

  const handleRunMergeExcel = async (overrideShortcut?: string) => {
    handleLaunchLiveStream("merge", overrideShortcut);
  };

  const handleRunAttendance = async () => {
    setIsLoading(true);
    showSideAlert("Starting ERP Attendance Report Download...", "info");
    try {
      const res = await axios.get(`${baseUrl}/api/rpa/scheduler/run-attendance`, {
        params: {
          compcode: compCode,
          dateFrom: schedulerParams.attDateFrom,
          dateTo: schedulerParams.attDateTo,
        },
      });
      setLastResult(res.data);
      if (res.data?.success) {
        showSideAlert(`Report Downloaded: ${res.data?.summary?.fileName}`, "success");
      } else {
        showSideAlert(res.data?.message || "Download failed", "error");
      }
    } catch (err: any) {
      showSideAlert(err.response?.data?.error || err.message, "error");
      setLastResult({ success: false, error: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunAll = async () => {
    setIsLoading(true);
    showSideAlert("Executing Master Scheduler (Email + Attendance Report Download)...", "info");
    try {
      const res = await axios.get(`${baseUrl}/api/rpa/scheduler/run-all`, {
        params: { compcode: compCode },
      });
      setLastResult(res.data);
      showSideAlert(res.data?.message || "Master scheduler finished.", res.data?.success ? "success" : "warning");
      fetchServers();
    } catch (err: any) {
      showSideAlert(err.response?.data?.error || err.message, "error");
      setLastResult({ success: false, error: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  // DataTable columns for servers with individual process toggles (Rana, Suwalka, Unicorn, etc.)
  const serverColumns = [
    {
      Header: "Server Name",
      accessor: "server_name",
      Cell: ({ row, value }: any) => (
        <div className="flex flex-col">
          <span className="text-base font-bold text-[#111827] dark:text-white">{value || "-"}</span>
          <span className="text-xs text-[#9CA3AF] font-mono">{row.original.shortcut_name}</span>
        </div>
      ),
    },
    {
      Header: "Server IP",
      accessor: "server_ip",
      Cell: ({ value }: any) => (
        <span className="text-sm font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#2563EB] dark:text-[#60A5FA]">
          {value || "-"}
        </span>
      ),
    },
    {
      Header: "RDP User",
      accessor: "rdp_username",
      Cell: ({ value }: any) => <span className="text-sm font-semibold">{value || "-"}</span>,
    },
    {
      Header: "Pipeline Step",
      accessor: "submit_action",
      Cell: ({ row }: any) => {
        const text = `${row.original.shortcut_name || ""} ${row.original.server_name || ""}`;
        const isSuwalka = /suwalka|outstanding/i.test(text);
        const isRana = /rana/i.test(text);
        const isDmsOnly = !isSuwalka && !isRana && (/dms/i.test(row.original.submit_action || "") || Boolean(row.original.is_dms_active));
        if (isSuwalka) {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#ECFDF5] dark:bg-[#064E3B]/40 text-[#059669] dark:text-[#6EE7B7] border border-[#A7F3D0] dark:border-[#065F46]">
              <FileSpreadsheet className="w-3 h-3" /> 5-Sheet Merge Excel
            </span>
          );
        }
        if (isRana) {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#2563EB] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-[#1E40AF]">
              <Mail className="w-3 h-3" /> 2-Mail (Delv + BND)
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FAF5FF] dark:bg-[#3B0764]/40 text-[#9333EA] dark:text-[#D8B4FE] border border-[#E9D5FF] dark:border-[#581C87]">
            <Radio className="w-3 h-3" /> {isDmsOnly ? "DMS Master + DMSYNC" : "Standard VYNFINANCE"}
          </span>
        );
      },
    },
    {
      Header: "DMS Sync",
      accessor: "is_dms_active",
      Cell: ({ row }: any) => {
        const dmsActive = Boolean(row.original.is_dms_active);
        const isToggling = togglingServerProcess?.id === row.original.id && togglingServerProcess?.process === "dms";
        return (
          <div
            className={`flex items-center gap-2 cursor-pointer select-none py-1 ${
              isToggling ? "opacity-50 pointer-events-none" : ""
            }`}
            onClick={() => !isToggling && handleToggleServerProcess(row.original.id, "dms")}
            title={dmsActive ? "DMS is ON (Click to turn OFF)" : "DMS is OFF (Click to turn ON)"}
          >
            <div
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out ${
                dmsActive ? "bg-[#9333EA] shadow-sm shadow-[#D8B4FE] dark:shadow-none" : "bg-[#D1D5DB] dark:bg-[#374151]"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                  dmsActive ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </div>
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                dmsActive ? "text-[#9333EA] dark:text-[#C084FC]" : "text-[#9CA3AF] dark:text-[#6B7280]"
              }`}
            >
              {dmsActive ? "ON" : "OFF"}
            </span>
          </div>
        );
      },
    },
    {
      Header: "Email Dispatch",
      accessor: "is_email_active",
      Cell: ({ row }: any) => {
        const emailActive = Boolean(row.original.is_email_active);
        const isToggling = togglingServerProcess?.id === row.original.id && togglingServerProcess?.process === "email";
        return (
          <div
            className={`flex items-center gap-2 cursor-pointer select-none py-1 ${
              isToggling ? "opacity-50 pointer-events-none" : ""
            }`}
            onClick={() => !isToggling && handleToggleServerProcess(row.original.id, "email")}
            title={emailActive ? "Email is ON (Click to turn OFF)" : "Email is OFF (Click to turn ON)"}
          >
            <div
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out ${
                emailActive ? "bg-[#2563EB] shadow-sm shadow-[#93C5FD] dark:shadow-none" : "bg-[#D1D5DB] dark:bg-[#374151]"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                  emailActive ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </div>
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                emailActive ? "text-[#2563EB] dark:text-[#60A5FA]" : "text-[#9CA3AF] dark:text-[#6B7280]"
              }`}
            >
              {emailActive ? "ON" : "OFF"}
            </span>
          </div>
        );
      },
    },
    {
      Header: "Email Processes",
      accessor: "email_processes",
      Cell: ({ row }: any) => {
        const enabledList: string[] = Array.isArray(row.original.email_processes) ? row.original.email_processes : [];
        return (
          <div className="flex flex-wrap items-center gap-1.5 py-0.5">
            {emailProcessCatalog.map((proc) => {
              const checked = enabledList.includes(proc.id);
              const busy =
                togglingEmailProcess?.id === row.original.id &&
                togglingEmailProcess?.processId === proc.id;
              return (
                <button
                  key={proc.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleEmailProcess(row.original.id, proc.id)}
                  title={`${proc.label} — ${checked ? "ON (Click to disable)" : "OFF (Click to enable)"}`}
                  style={
                    checked
                      ? { backgroundColor: proc.color || "#2563EB", borderColor: proc.color || "#2563EB", color: "#FFFFFF" }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border transition-all ${
                    busy ? "opacity-50 cursor-wait" : "cursor-pointer"
                  } ${
                    checked
                      ? "shadow-sm"
                      : "bg-[#F3F4F6] dark:bg-[#1F2937] text-[#6B7280] dark:text-[#9CA3AF] border-[#D1D5DB] dark:border-[#374151] hover:border-[#9CA3AF]"
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-sm inline-flex items-center justify-center text-[9px] font-extrabold ${
                      checked ? "bg-white text-[#111827]" : "border border-[#9CA3AF] bg-transparent"
                    }`}
                  >
                    {checked ? "✓" : ""}
                  </span>
                  <span>{proc.shortLabel}</span>
                </button>
              );
            })}
          </div>
        );
      },
    },
    {
      Header: "Merge Excel",
      accessor: "is_merge_active",
      Cell: ({ row }: any) => {
        const mergeActive = Boolean(row.original.is_merge_active);
        const isToggling = togglingServerProcess?.id === row.original.id && togglingServerProcess?.process === "merge";
        return (
          <div
            className={`flex items-center gap-2 cursor-pointer select-none py-1 ${
              isToggling ? "opacity-50 pointer-events-none" : ""
            }`}
            onClick={() => !isToggling && handleToggleServerProcess(row.original.id, "merge")}
            title={mergeActive ? "Merge Excel is ON (Click to turn OFF)" : "Merge Excel is OFF (Click to turn ON)"}
          >
            <div
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out ${
                mergeActive ? "bg-[#059669] shadow-sm shadow-[#A7F3D0] dark:shadow-none" : "bg-[#D1D5DB] dark:bg-[#374151]"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                  mergeActive ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </div>
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                mergeActive ? "text-[#059669] dark:text-[#34D399]" : "text-[#9CA3AF] dark:text-[#6B7280]"
              }`}
            >
              {mergeActive ? "ON" : "OFF"}
            </span>
          </div>
        );
      },
    },
    {
      Header: "Server Status",
      accessor: "is_active",
      Cell: ({ row }: any) => {
        const active = Boolean(row.original.is_active);
        return (
          <div
            className="flex items-center gap-2 cursor-pointer select-none py-1"
            onClick={() => handleToggle(row.original.id)}
            title={active ? "Server is Active (Click to Deactivate)" : "Server is Inactive (Click to Activate)"}
          >
            <div
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out ${
                active ? "bg-[#059669] shadow-sm shadow-[#6EE7B7] dark:shadow-none" : "bg-[#D1D5DB] dark:bg-[#374151]"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                  active ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </div>
            <span
              className={`text-xs font-bold ${
                active ? "text-[#059669] dark:text-[#34D399]" : "text-[#9CA3AF] dark:text-[#6B7280]"
              }`}
            >
              {active ? "Active" : "Inactive"}
            </span>
          </div>
        );
      },
    },
    {
      Header: "Last Run",
      accessor: "last_run_at",
      Cell: ({ row }: any) => {
        const at = row.original.last_run_at;
        const status = row.original.last_run_status;
        if (!at) return <span className="text-[#94A3B8] text-xs font-semibold">Never</span>;
        return (
          <div className="flex flex-col">
            <span className={status === "SUCCESS" ? "text-[#059669] text-xs font-bold" : "text-[#DC2626] text-xs font-bold"}>
              {status || "RUN"}
            </span>
            <span className="text-[#94A3B8] text-[11px] font-medium">
              {new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        );
      },
    },
    {
      Header: "Controls",
      accessor: "id",
      Cell: ({ row }: any) => {
        return (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2.5 text-xs font-bold text-[#9333EA] hover:text-[#7E22CE] hover:bg-[#FAF5FF] dark:hover:bg-[#3B0764]/40 border-[#E9D5FF] flex"
              onClick={() => handleRunDms(row.original.shortcut_name)}
              title="Run DMS for this server now"
            >
              <Play className="w-3 h-3 mr-1 fill-current" /> <span>DMS</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2.5 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] dark:hover:bg-[#1E3A8A]/40 border-[#BFDBFE] flex"
              onClick={() => handleRunEmail(row.original.shortcut_name)}
              title="Run Email for this server now"
            >
              <Mail className="w-3 h-3 mr-1" /> <span> Email</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2.5 text-xs font-bold text-[#059669] hover:text-[#047857] hover:bg-[#ECFDF5] dark:hover:bg-[#064E3B]/40 border-[#A7F3D0] flex"
              onClick={() => handleRunMergeExcel(row.original.shortcut_name)}
              title="Run & live screencast 5-Sheet Merge Excel (Suwalka)"
            >
              <FileSpreadsheet className="w-3 h-3 mr-1" /> <span>Merge Excel</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2 text-xs font-bold"
              onClick={() => handleEdit(row.original)}
              title="Edit configuration"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2 text-xs font-bold text-[#DC2626] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#450A0A]"
              onClick={() => handleDelete(row.original.id)}
              title="Delete configuration"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="grid grid-cols-12 gap-4 pb-12">
      {/* ── 1. HEADER ── */}
      <div className="col-span-12">
        <div className="rounded-t bg-header dark:bg-black px-2 md:px-6 py-2.5 border dark:border-borderColor-dark">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-7 h-7 text-white dark:text-[#37a9dd]" />
              <div>
                <h1 className="font-bold sm:text-sm md:text-lg lg:text-xl text-white dark:text-[#37a9dd] flex items-center gap-x-2 uppercase tracking-wide">
                  Autovyn RPA Master Hub
                </h1>
                <p className="text-sm text-[#E2E8F0] dark:text-[#94A3B8]">
                  VYNFINANCE Remote Desktop Credential Vault & Per-Server Process Controls
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Link
                href="/autovyn/rpa/studio"
                className="font-semibold text-xs h-9 px-3 rounded inline-flex items-center gap-1.5 shadow bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition"
                title="Open No-Code Interactive RDP Recorder & Workflow Studio"
              >
                <Wand2 className="w-3.5 h-3.5" /> <span>No-Code Studio</span>
              </Link>

              <Button
                variant="save"
                className="font-semibold text-xs h-9 flex items-center gap-1.5 shadow"
                onClick={openCreateModal}
              >
                <Plus className="w-3.5 h-3.5" /> <span>Create</span>
              </Button>

              <Button
                variant="save"
                className="font-semibold text-xs h-9 flex items-center gap-1.5 shadow bg-[#059669] hover:bg-[#047857]"
                onClick={() => handleRunMergeExcel()}
                title="Run 5-Sheet Merge Excel on all servers where Merge Excel is ON"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> <span>Run Merge Excel</span>
              </Button>

              <Button
                variant="save"
                className="font-semibold text-xs h-9 flex items-center gap-1.5 shadow bg-[#059669] hover:bg-[#047857]"
                onClick={handleRunAll}
                title="Run all active remote app servers in sequence"
              >
                Run Master Schedulers
              </Button>

              <Button
                variant="print"
                className="text-xs h-9"
                onClick={() => window.history.back()}
              >
                Back
              </Button>
            </div>
          </div>
        </div>

        {/* Status Count Ribbon with Process Counts */}
        <div className="mt-0 rounded-b p-2 md:p-3 bg-white dark:bg-black border border-borderColor dark:border-borderColor-dark shadow flex flex-wrap items-center justify-between gap-4 font-bold text-sm md:text-base">
          <div className="flex flex-wrap items-center gap-4">
            <div className="text-save flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#059669]" />
              <span>Active Servers :- {servers.filter((s) => s.is_active).length}</span>
            </div>
            <div className="text-[#9333EA] dark:text-[#C084FC] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#9333EA]" />
              <span>DMS Active :- {servers.filter((s) => s.is_active && s.is_dms_active).length}</span>
            </div>
            <div className="text-[#2563EB] dark:text-[#60A5FA] flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-[#2563EB]" />
              <span>Email Active :- {servers.filter((s) => s.is_active && s.is_email_active).length}</span>
            </div>
            <div className="text-[#059669] dark:text-[#34D399] flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
              <span>Merge Active :- {servers.filter((s) => s.is_active && s.is_merge_active).length}</span>
            </div>
            <div className="text-exit flex items-center gap-1.5">
              <XCircle className="w-4 h-4 text-[#DC2626]" />
              <span>Inactive Servers :- {servers.filter((s) => !s.is_active).length}</span>
            </div>
            <div className="text-primary flex items-center gap-1.5">
              <Server className="w-4 h-4 text-[#2563EB]" />
              <span>Total :- {servers.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-8 cursor-pointer flex items-center gap-1 text-xs flex"
              onClick={fetchServers}
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> <span> Refresh Table</span>
            </Button>
          </div>
        </div>
      </div>

      {/* ── 2. ON-DEMAND SCHEDULER EXECUTION CARDS (Task 1, Task 2 & Task 3) ── */}
      {/* Task 1: DMS Sync Schedular Box */}
      <div className="col-span-12 lg:col-span-4">
        <div className="rounded p-4 bg-white dark:bg-black border border-borderColor dark:border-borderColor-dark shadow h-full flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-borderColor dark:border-borderColor-dark text-[#9333EA] dark:text-[#C084FC] text-lg font-bold">
              <Database className="w-5 h-5" />
              <SmallTitle text="Task 1: DMS Sync Schedular" />
            </div>

            <div className="p-2.5 mb-3 rounded border text-xs flex items-center justify-between bg-[#FAF5FF]/60 dark:bg-[#3B0764]/30 border-[#E9D5FF] dark:border-[#581C87]/50 text-[#581C87] dark:text-[#E9D5FF]">
              <div className="flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Cron: 12:05 PM, 08:30 AM</span>
              </div>
              <span className="font-semibold">Runs on servers where DMS is ON</span>
            </div>

            <div className="space-y-2 text-lg">
              <SelectSearch
                title="Target DMS Server"
                name="dmsShortcut"
                labelClass="text-lg"
                placeholder="-- All Active DMS Servers --"
                selectedValue={schedulerParams.dmsShortcut}
                handleInputChange={handleSchedulerChange}
                options={[
                  { value: "", label: "-- Run All Active DMS Servers --" },
                  ...servers.map((s) => ({
                    value: s.shortcut_name,
                    label: `${s.shortcut_name} (${s.server_name})`,
                  })),
                ]}
              />
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic pt-1">
                Launches DMS shortcut, starts server cmd, downloads Master Data via Chrome, and processes DMSYNC.
              </p>
            </div>
          </div>

          <Button
            variant="save"
            className="w-full bg-[#9333EA] hover:bg-[#7E22CE] text-white font-bold mt-4"
            size="lg"
            onClick={() => handleRunDms()}
          >
            {/* <Play className="w-4 h-4 mr-1.5 fill-current" />  */}
            Run DMS Schedular Now
          </Button>
        </div>
      </div>

      {/* Task 2: Email Dispatch Box */}
      <div className="col-span-12 lg:col-span-4">
        <div className="rounded p-4 bg-white dark:bg-black border border-borderColor dark:border-borderColor-dark shadow h-full flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-borderColor dark:border-borderColor-dark text-[#2563EB] dark:text-[#60A5FA] text-lg font-bold">
              <Mail className="w-5 h-5" />
              <SmallTitle text="Task 2: VYNFINANCE Email Schedular" />
            </div>

            <div className="p-2.5 mb-3 rounded border text-xs flex items-center justify-between bg-[#EFF6FF]/60 dark:bg-[#1E3A8A]/30 border-[#BFDBFE] dark:border-[#1E40AF]/50 text-[#1E3A8A] dark:text-[#BFDBFE]">
              <div className="flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Cron: 12:15 PM, 08:00 AM</span>
              </div>
              <span className="font-semibold">Runs on servers where Email is ON</span>
            </div>

            <div className="space-y-2 text-lg">
              <SelectSearch
                title="Target Shortcut"
                name="emailShortcut"
                labelClass="text-lg"
                placeholder="-- All Active Email Servers --"
                selectedValue={schedulerParams.emailShortcut}
                handleInputChange={handleSchedulerChange}
                options={[
                  { value: "", label: "-- All Active Email Servers --" },
                  ...servers.map((s) => ({
                    value: s.shortcut_name,
                    label: `${s.shortcut_name} (${s.server_name})`,
                  })),
                ]}
              />

              <div className="grid grid-cols-2 gap-2">
                <Ainput
                  title="Date From"
                  type="date"
                  name="emailDateFrom"
                  labelClass="text-lg"
                  value={schedulerParams.emailDateFrom}
                  handleInputChange={handleSchedulerChange}
                  placeholder="01/MM/YY"
                />
                <Ainput
                  title="Date Upto"
                  type="date"
                  labelClass="text-lg"
                  name="emailDateUpto"
                  value={schedulerParams.emailDateUpto}
                  handleInputChange={handleSchedulerChange}
                  placeholder="DD/MM/YY"
                />
              </div>
            </div>
          </div>

          <Button
            variant="save"
            className="w-full font-bold mt-4"
            size="lg"
            onClick={() => handleRunEmail()}
          >
            {/* <Play className="w-4 h-4 mr-1.5 fill-current" />  */}
            Run Email Schedular Now
          </Button>
        </div>
      </div>

      {/* Task 3: Attendance Report Download Box */}
      <div className="col-span-12 lg:col-span-4">
        <div className="rounded p-4 bg-white dark:bg-black border border-borderColor dark:border-borderColor-dark shadow h-full flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-borderColor dark:border-borderColor-dark text-[#059669] dark:text-[#34D399] text-lg font-bold">
              <Download className="w-5 h-5" />
              <SmallTitle text="Task 3: Attendance Report Download" />
            </div>

            <div className="p-2.5 mb-3 rounded border text-xs flex items-center justify-between bg-[#ECFDF5]/60 dark:bg-[#064E3B]/30 border-[#A7F3D0] dark:border-[#065F46]/50 text-[#064E3B] dark:text-[#A7F3D0]">
              <div className="flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Cron: 12:15 PM, 08:00 AM</span>
              </div>
              <span className="font-semibold">All Connected Branches</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <Ainput
                  title="Date From"
                  labelClass="text-lg"
                  type="date"
                  name="attDateFrom"
                  value={schedulerParams.attDateFrom}
                  handleInputChange={handleSchedulerChange}
                />
                <Ainput
                  title="Date To"
                  labelClass="text-lg"
                  type="date"
                  name="attDateTo"
                  value={schedulerParams.attDateTo}
                  handleInputChange={handleSchedulerChange}
                />
              </div>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic pt-1">
                Downloads monthly attendance logs and biometric records for ERP payroll processing.
              </p>
            </div>
          </div>

          <Button
            variant="save"
            size="lg"
            className="w-full bg-[#059669] hover:bg-[#047857] text-white font-bold mt-4"
            onClick={handleRunAttendance}
          >
            {/* <Download className="w-4 h-4 mr-1.5" />  */}
            Download Report Now
          </Button>
        </div>
      </div>

      {/* ── 3. CONFIGURED SERVERS TABLE (Per-Server Row Controls for Rana, Suwalka, Unicorn) ── */}
      <div className="col-span-12">
        <div className="rounded-t p-3 bg-white dark:bg-black border border-b-0 border-borderColor dark:border-borderColor-dark flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <MediumTitle text={`Configured Remote Desktop Servers (${servers.length})`} />
          </div>
          <Button
            variant="save"
            size="sm"
            className="text-xs h-7 flex items-center gap-1 cursor-pointer "
            onClick={openCreateModal}
          >
            <Plus className="w-3.5 h-3.5" /> <span> Add Server</span>
          </Button>
        </div>

        <div className="rounded-b p-2 md:p-4 bg-white dark:bg-black border border-borderColor dark:border-borderColor-dark shadow">
          <DataTable
            columns={serverColumns}
            selectValue="id"
            data={servers}
            height="380px"
            size="text-lg"
            headerClassName="text-lg font-bold"
            labelClassName="text-lg font-semibold"
            filterPosition="FilterData"
            numericFilterColumns={[]}
          />
        </div>
      </div>

      {/* ── 4. CREATE / EDIT SERVER VAULT MODAL (Dialog) ── */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto p-4 md:p-6 bg-white dark:bg-black border border-borderColor dark:border-borderColor-dark">
          <DialogHeader className="pb-2 border-b border-borderColor dark:border-borderColor-dark">
            <DialogTitle className="text-base font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Key className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>{isEditing ? `Edit Server Configuration (#${editingId})` : "Create New Server Credentials Vault"}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2">
              {/* Server Name */}
              <div className="w-full">
                <Ainput
                  title="Server / Dealership Name"
                  type="text"
                  name="server_name"
                  labelClass="text-lg"
                  className="text-lg px-2 h-10"
                  value={formData.server_name}
                  handleInputChange={handleInputChange}
                  required={true}
                  placeholder="e.g. Rana motors Startup (Email Dispatch)"
                />
              </div>

              {/* Shortcut File Name */}
              <div className="w-full">
                <Ainput
                  title="Shortcut File (.rdp)"
                  labelClass="text-lg"
                  className="text-lg px-2 h-10 "
                  type="text"
                  name="shortcut_name"
                  value={formData.shortcut_name}
                  handleInputChange={handleInputChange}
                  required={true}
                  placeholder="e.g. Rana motors Startup.rdp"
                />
              </div>

              {/* Server IP & Port */}
              <div className="w-full">
                <Ainput
                  title="Server IP & Port"
                  labelClass="text-lg"
                  className="text-lg px-2 h-10 "
                  type="text"
                  name="server_ip"
                  value={formData.server_ip}
                  handleInputChange={handleInputChange}
                  placeholder="e.g. 103.74.65.30:4638"
                />
              </div>

              {/* Execution Priority Order */}
              <div className="w-full">
                <Ainput
                  title="Execution Priority Order"
                  className="text-lg px-2 h-10 "
                  labelClass="text-lg"
                  type="number"
                  name="execution_order"
                  value={formData.execution_order}
                  handleInputChange={handleInputChange}
                  placeholder="1"
                />
              </div>

              {/* Windows RDP Username */}
              <div className="w-full">
                <Ainput
                  title="Windows RDP Username"
                  labelClass="text-lg"
                  className="text-lg px-2 h-10 "
                  type="text"
                  name="rdp_username"
                  value={formData.rdp_username}
                  handleInputChange={handleInputChange}
                  placeholder="e.g. atendra"
                />
              </div>

              {/* Windows RDP Password */}
              <div className="w-full relative">
                <Ainput
                  title="Windows RDP Password"
                  className="text-lg px-2 h-10 "
                  labelClass="text-lg"
                  type={showRdpPass ? "text" : "password"}
                  name="rdp_password"
                  value={formData.rdp_password}
                  handleInputChange={handleInputChange}
                  placeholder="e.g. user@123"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-10 h-7 w-7 text-[#94A3B8] hover:text-[#475569] p-0"
                  onClick={() => setShowRdpPass(!showRdpPass)}
                  title={showRdpPass ? "Hide password" : "Show password"}
                >
                  {showRdpPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>

              {/* VYNFINANCE App User */}
              <div className="w-full">
                <Ainput
                  title="VYNFINANCE Software User"
                  labelClass="text-lg"
                  className="text-lg px-2 h-10 "
                  type="text"
                  name="app_username"
                  value={formData.app_username}
                  handleInputChange={handleInputChange}
                  placeholder="e.g. admin"
                />
              </div>

              {/* VYNFINANCE App Password */}
              <div className="w-full relative">
                <Ainput
                  title="VYNFINANCE Software Password"
                  labelClass="text-lg"
                  className="text-lg px-2 h-10 "
                  type={showAppPass ? "text" : "password"}
                  name="app_password"
                  value={formData.app_password}
                  handleInputChange={handleInputChange}
                  placeholder="e.g. $ecure@0273"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-10 h-7 w-7 text-[#94A3B8] hover:text-[#475569] p-0"
                  onClick={() => setShowAppPass(!showAppPass)}
                  title={showAppPass ? "Hide password" : "Show password"}
                >
                  {showAppPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            {/* Process Active / Inactive Checkboxes */}
            <div className="p-3 rounded-lg border border-borderColor dark:border-borderColor-dark bg-[#F8FAFC] dark:bg-[#0F172A]/40 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6B7280] block mb-1">
                Automation Process Authorizations
              </span>
              <div className="flex flex-wrap items-center gap-6">
                <Acheckbox
                  name="is_dms_active"
                  label="Enable DMS Sync for this Server"
                  value={formData.is_dms_active}
                  handleInputChange={handleInputChange}
                />
                <Acheckbox
                  name="is_email_active"
                  label="Enable Email Dispatch for this Server"
                  value={formData.is_email_active}
                  handleInputChange={handleInputChange}
                />
                <Acheckbox
                  name="is_merge_active"
                  label="Enable Merge Excel (5-Sheet) for this Server"
                  value={formData.is_merge_active}
                  handleInputChange={handleInputChange}
                />
              </div>

              {/* Dynamic Email Processes Checkboxes (scales to future mail processes without adding DB columns) */}
              <div className="pt-2 mt-2 border-t border-borderColor dark:border-borderColor-dark">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA] block mb-1.5">
                  Email Processes (Checked Mails Will Run For This Server)
                </span>
                <div className="flex flex-wrap items-center gap-4">
                  {emailProcessCatalog.map((proc) => {
                    const isChecked = Array.isArray(formData.email_processes) && formData.email_processes.includes(proc.id);
                    return (
                      <label
                        key={proc.id}
                        className="flex items-start gap-2 cursor-pointer select-none p-2 rounded border border-borderColor dark:border-borderColor-dark bg-white dark:bg-[#111827] hover:border-[#2563EB]"
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 accent-[#2563EB] cursor-pointer"
                          checked={isChecked}
                          onChange={() => {
                            const cur = Array.isArray(formData.email_processes) ? [...formData.email_processes] : [];
                            const idx = cur.indexOf(proc.id);
                            if (idx >= 0) cur.splice(idx, 1);
                            else cur.push(proc.id);
                            handleInputChange("email_processes", cur);
                          }}
                        />
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-[#111827] dark:text-white">{proc.label}</span>
                          <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">{proc.description}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-borderColor dark:border-borderColor-dark flex items-center justify-between flex-wrap gap-3">
              <Acheckbox
                name="is_active"
                label="Enable Server (Overall Active)"
                value={formData.is_active}
                handleInputChange={handleInputChange}
              />

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="text-xs h-8"
                  onClick={() => {
                    setIsModalOpen(false);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="save" className="text-xs h-8 px-4 font-bold">
                  {isEditing ? "Update Server Credentials" : "Save to Vault"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* DMS Live Stream & Screencast Modal */}
      <Dialog
        open={isDmsModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            cleanupDmsStream();
            setIsDmsModalOpen(false);
          }
        }}
      >
        <DialogContent
          className={`overflow-hidden p-0 bg-[#0B0F19] text-white border border-[#1E293B] shadow-2xl transition-all duration-300 ${
            dmsFullscreen
              ? "max-w-[98vw] w-[98vw] h-[96vh] max-h-[96vh] rounded-xl flex flex-col"
              : "max-w-6xl w-[94vw] h-[88vh] max-h-[88vh] rounded-2xl flex flex-col"
          }`}
        >
          {/* Top Bar */}
          <div className="px-5 py-3.5 bg-[#111827] border-b border-[#1F2937] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="relative flex h-3 w-3">
                  {isDmsRunning ? (
                    <>
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F87171] opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-[#EF4444]"></span>
                    </>
                  ) : dmsCompleted ? (
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-[#10B981]"></span>
                  ) : (
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-[#F59E0B]"></span>
                  )}
                </span>
                <span className="font-extrabold text-sm tracking-wide text-white uppercase flex items-center gap-1.5">
                  {liveStreamMode === "merge" ? (
                    <FileSpreadsheet className="w-4 h-4 text-[#34D399]" />
                  ) : liveStreamMode === "email" ? (
                    <Mail className="w-4 h-4 text-[#60A5FA]" />
                  ) : (
                    <Radio className="w-4 h-4 text-[#C084FC]" />
                  )}
                  {liveStreamMode === "merge"
                    ? "Suwalka 5-Sheet Merge Excel Screencast"
                    : liveStreamMode === "email"
                    ? "Email Dispatch Live Screencast"
                    : "DMS Live Screencast"}
                </span>
              </div>

              <div className="hidden sm:flex items-center gap-2 text-xs bg-[#1F2937] px-2.5 py-1 rounded-md border border-[#374151]">
                <Server
                  className={`w-3.5 h-3.5 ${
                    liveStreamMode === "merge"
                      ? "text-[#34D399]"
                      : liveStreamMode === "email"
                      ? "text-[#60A5FA]"
                      : "text-[#C084FC]"
                  }`}
                />
                <span
                  className={`font-mono ${
                    liveStreamMode === "merge"
                      ? "text-[#A7F3D0]"
                      : liveStreamMode === "email"
                      ? "text-[#BFDBFE]"
                      : "text-[#E9D5FF]"
                  }`}
                >
                  {dmsServerProgress.total > 1
                    ? `[${dmsServerProgress.index}/${dmsServerProgress.total}] ${dmsActiveServer}`
                    : dmsActiveServer || "Active Server"}
                  {dmsActiveIp ? ` (${dmsActiveIp})` : ""}
                </span>
              </div>

              {isDmsRunning && (
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded border animate-pulse ${
                    liveStreamMode === "merge"
                      ? "bg-[#059669]/25 text-[#6EE7B7] border-[#10B981]/40"
                      : liveStreamMode === "email"
                      ? "bg-[#2563EB]/25 text-[#93C5FD] border-[#3B82F6]/40"
                      : "bg-[#9333EA]/25 text-[#D8B4FE] border-[#A855F7]/40"
                  }`}
                >
                  {liveStreamMode === "merge"
                    ? "MERGING EXCEL LIVE"
                    : liveStreamMode === "email"
                    ? "DISPATCHING LIVE"
                    : "SYNCING LIVE"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-mono bg-[#030712]/70 px-2.5 py-1 rounded-md border border-[#1F2937] text-[#D1D5DB]">
                <Clock className="w-3.5 h-3.5 text-[#FBBF24]" />
                <span>{formatElapsed(dmsElapsed)}</span>
              </div>

              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2.5 text-xs bg-[#1E293B] hover:bg-[#334155] border-[#334155] text-[#E5E7EB] flex"
                onClick={() => setShowScreenView(!showScreenView)}
                title={showScreenView ? "Focus on Logs Only" : "Show Remote Screencast"}
              >
                <Monitor className="w-3.5 h-3.5 mr-1 text-[#22D3EE]" />
                {showScreenView ? "Hide Screen" : "Show Screen"}
              </Button>

              <Button
                size="sm"
                variant="outline"
                className="h-8 w-8 p-0 bg-[#1E293B] hover:bg-[#334155] border-[#334155] text-[#E5E7EB]"
                onClick={() => setDmsFullscreen(!dmsFullscreen)}
                title={dmsFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              >
                {dmsFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </Button>

              <Button
                size="sm"
                variant="outline"
                className="h-8 w-8 p-0 bg-[#1E293B] hover:bg-[#7F1D1D]/50 border-[#334155] text-[#E5E7EB] hover:text-[#FCA5A5]"
                onClick={() => {
                  cleanupDmsStream();
                  setIsDmsModalOpen(false);
                }}
                title="Close"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Stepper Progress Bar */}
          <div className="px-5 py-3 bg-[#0F172A] border-b border-[#1E293B] shrink-0">
            {dmsServerQueue.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 mb-2.5 pb-2 border-b border-[#1E293B]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">Server Queue:</span>
                {dmsServerQueue.map((srv, idx) => {
                  const sIdx = idx + 1;
                  const isDone = dmsCompleted || sIdx < dmsServerProgress.index;
                  const isActive = !dmsCompleted && sIdx === dmsServerProgress.index;
                  return (
                    <div
                      key={srv.id || sIdx}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono border ${
                        isDone
                          ? "bg-[#064E3B]/50 border-[#059669] text-[#6EE7B7]"
                          : isActive
                          ? "bg-[#581C87]/60 border-[#A855F7] text-[#F3E8FF] font-semibold"
                          : "bg-[#111827] border-[#1F2937] text-[#6B7280]"
                      }`}
                    >
                      <span>{isDone ? "✅" : isActive ? "🔄" : "⏳"}</span>
                      <span>
                        {sIdx}. {srv.shortcut_name}
                        {srv.server_ip ? ` (${srv.server_ip})` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="grid grid-cols-4 gap-2 mb-2">
              {(liveStreamMode === "merge"
                ? [
                    { no: 1, label: "RDP & Accounts Login" },
                    { no: 2, label: "Sheet 1/5: Outstanding" },
                    { no: 3, label: "Sheets 2-5 Export & Merge" },
                    { no: 4, label: "5/5 Verify & SMTP Email" },
                  ]
                : liveStreamMode === "email"
                ? [
                    { no: 1, label: "RDP & ERP Launch" },
                    { no: 2, label: "Accounts Login" },
                    { no: 3, label: "Startup Mail (Delv.Date)" },
                    { no: 4, label: "ICM Register (BND) Mail" },
                  ]
                : [
                    { no: 1, label: "RDP & Session Init" },
                    { no: 2, label: "CMD & App Startup" },
                    { no: 3, label: "Chrome Master Sync" },
                    { no: 4, label: "DMSync DB Process" },
                  ]
              ).map((s) => {
                const isPassed = dmsStep > s.no || dmsCompleted;
                const isCurrent = dmsStep === s.no && !dmsCompleted;
                return (
                  <div
                    key={s.no}
                    className={`flex items-center gap-2 p-2 rounded-lg border transition-all ${
                      isPassed
                        ? "bg-[#064E3B]/40 border-[#065F46] text-[#6EE7B7]"
                        : isCurrent
                        ? liveStreamMode === "merge"
                          ? "bg-[#064E3B]/60 border-[#10B981] text-[#D1FAE5]"
                          : liveStreamMode === "email"
                          ? "bg-[#1E3A8A]/50 border-[#2563EB] text-[#DBEAFE]"
                          : "bg-[#581C87]/40 border-[#9333EA] text-[#E9D5FF]"
                        : "bg-[#1E293B]/40 border-[#1F2937] text-[#6B7280]"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                        isPassed
                          ? "bg-[#10B981] text-[#000000]"
                          : isCurrent
                          ? liveStreamMode === "merge"
                            ? "bg-[#10B981] text-white animate-pulse"
                            : liveStreamMode === "email"
                            ? "bg-[#3B82F6] text-white animate-pulse"
                            : "bg-[#A855F7] text-white animate-pulse"
                          : "bg-[#1F2937] text-[#9CA3AF]"
                      }`}
                    >
                      {isPassed ? <Check className="w-3 h-3 stroke-[3]" /> : s.no}
                    </div>
                    <span className="text-xs font-semibold truncate">{s.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Current Step Status Line */}
            <div className="flex items-center justify-between text-xs pt-1 border-t border-[#1E293B]">
              <div className="flex items-center gap-2 truncate">
                <span className="text-[#C084FC] font-bold uppercase tracking-wider text-[11px]">
                  {dmsCompleted ? "COMPLETED" : `STEP ${dmsStep || 1} IN PROGRESS:`}
                </span>
                <span className="text-[#E5E7EB] font-medium truncate">{dmsStepTitle || "Waiting for stream..."}</span>
                {dmsStepDetail && (
                  <span className="hidden md:inline text-[#9CA3AF] text-[11px] truncate">({dmsStepDetail})</span>
                )}
              </div>

              {dmsError ? (
                <span className="text-[#F87171] font-bold flex items-center gap-1 text-[11px]">
                  <AlertCircle className="w-3.5 h-3.5" /> ERROR DETECTED
                </span>
              ) : isDmsRunning ? (
                <span className="text-[#22D3EE] font-mono text-[11px] flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin" /> RUNNING
                </span>
              ) : (
                <span className="text-[#34D399] font-semibold text-[11px]">READY</span>
              )}
            </div>
          </div>

          {/* Main Visual Workspace: Remote Screencast (Left) + Terminal Console (Right) */}
          <div className="flex-1 min-h-0 p-4 grid grid-cols-12 gap-4 bg-[#090D16] overflow-hidden">
            {/* Screencast Screen */}
            {showScreenView && (
              <div
                className={`flex flex-col rounded-xl border border-[#1E293B] bg-[#000000]/70 overflow-hidden shadow-inner ${
                  showScreenView ? "col-span-12 lg:col-span-7" : "hidden"
                }`}
              >
                <div className="px-3.5 py-2 bg-[#111827] border-b border-[#1F2937] flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#D1D5DB]">
                    <Monitor className="w-4 h-4 text-[#22D3EE]" />
                    <span>Remote Display Screencast</span>
                    <span className="text-[10px] text-[#6B7280] font-mono">1360x768 LIVE</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse"></span>
                    <span className="text-[11px] text-[#9CA3AF] font-mono">Live Video Stream (15 FPS • Instant Cursor)</span>
                  </div>
                </div>

                <div
                  className="flex-1 bg-[#000000] flex items-center justify-center p-2 relative overflow-hidden group"
                  style={{ containerType: "size" } as React.CSSProperties}
                >
                  {dmsScreenSrc ? (
                    <div
                      className="relative overflow-hidden rounded border border-[#111827] shadow-md"
                      style={{
                        width: "min(100cqw, calc(100cqh * 1360 / 768))",
                        height: "min(100cqh, calc(100cqw * 768 / 1360))",
                      }}
                    >
                      <img
                        src={dmsScreenSrc}
                        alt="Remote Desktop Live Screen"
                        className="w-full h-full object-fill block select-none"
                      />
                      {liveCursor && (
                        <div
                          className="pointer-events-none absolute z-20 transition-all duration-75 ease-linear"
                          style={{
                            left: `${Math.max(0, Math.min(100, (liveCursor.x / 1360) * 100))}%`,
                            top: `${Math.max(0, Math.min(100, (liveCursor.y / 768) * 100))}%`,
                          }}
                        >
                          {/* Click / Double-Click Ripple Animation */}
                          {(liveCursor.kind === "click" || liveCursor.kind === "dblclick") &&
                            cursorNow - liveCursor.at < 2500 && (
                              <span
                                key={`ripple-${liveCursor.seq}`}
                                className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 animate-ping ${
                                  liveCursor.kind === "dblclick"
                                    ? "border-[#F59E0B] bg-[#F59E0B]/20"
                                    : "border-[#EF4444] bg-[#EF4444]/20"
                                }`}
                              />
                            )}
                          {/* Crisp SVG Cursor Pointer Tip at Exact Coordinate */}
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] -translate-x-[2px] -translate-y-[2px]"
                          >
                            <path
                              d="M3 2L19 12L12 14L15 21L12 22L9 15L4 19Z"
                              fill={liveCursor.kind === "dblclick" ? "#FBBF24" : "#22D3EE"}
                              stroke="#000000"
                              strokeWidth="1.8"
                            />
                          </svg>
                          <div className="mt-0.5 ml-3 px-1.5 py-0.5 rounded bg-[#000000]/85 border border-[#374151] text-[9px] font-mono text-[#E5E7EB] whitespace-nowrap">
                            {liveCursor.kind === "dblclick"
                              ? "2x Click"
                              : liveCursor.kind === "click"
                              ? "Click"
                              : "Move"}{" "}
                            ({liveCursor.x},{liveCursor.y})
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-3 text-[#9CA3AF] text-xs">
                      <RefreshCw className="w-7 h-7 text-[#22D3EE] animate-spin" />
                      <span>
                        Connecting to {dmsActiveServer}
                        {dmsActiveIp ? ` (${dmsActiveIp})` : ""} &amp; waiting for live display...
                      </span>
                    </div>
                  )}
                  <div className="absolute bottom-3 left-4 px-2 py-1 bg-[#000000]/80 rounded text-[10px] font-mono text-[#9CA3AF] border border-[#1F2937] z-30">
                    Host: {dmsActiveServer}
                    {dmsActiveIp ? ` (${dmsActiveIp})` : ""} •{" "}
                    {dmsScreenSrc ? "Live 15 FPS Video Active" : "Connecting..."}
                    {liveCursor ? ` • Cursor (${liveCursor.x}, ${liveCursor.y})` : ""}
                  </div>
                </div>
              </div>
            )}

            {/* Terminal Console */}
            <div
              className={`flex flex-col rounded-xl border border-[#1E293B] bg-[#0A0E17] overflow-hidden shadow-inner ${
                showScreenView ? "col-span-12 lg:col-span-5" : "col-span-12"
              }`}
            >
              <div className="px-3.5 py-2 bg-[#111827] border-b border-[#1F2937] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#D1D5DB]">
                  <Terminal className="w-4 h-4 text-[#C084FC]" />
                  <span>Real-Time Logs (SSE)</span>
                  <span className="text-[10px] text-[#C084FC] bg-[#3B0764]/60 px-1.5 py-0.5 rounded font-mono">
                    {dmsLogs.length} events
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-[11px] text-[#9CA3AF] hover:text-white hover:bg-[#1F2937]"
                  onClick={handleCopyLogs}
                >
                  {isCopiedLog ? (
                    <>
                      <Check className="w-3 h-3 mr-1 text-[#34D399]" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 mr-1" /> Copy Log
                    </>
                  )}
                </Button>
              </div>

              {/* Log Messages Box with Auto-scroll */}
              <div
                ref={logTerminalRef}
                className="flex-1 p-3 overflow-y-auto font-mono text-[11px] leading-relaxed space-y-1 bg-[#050811] text-[#D1D5DB] select-text"
              >
                {dmsLogs.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-[#4B5563]">
                    Connecting to live stream event source...
                  </div>
                ) : (
                  dmsLogs.map((logLine, idx) => {
                    const isError = /error|fail|reject|invalid|❌/i.test(logLine);
                    const isSuccess = /success|completed|verified|🎉|✅/i.test(logLine);
                    const isStep = /\[STEP|\[RANA|\[DMS|\[INIT|▶|═/i.test(logLine);
                    const isWarn = /warn|notice|retry|⚠️/i.test(logLine);

                    return (
                      <div
                        key={idx}
                        className={`break-all ${
                          isError
                            ? "text-[#F87171] font-semibold"
                            : isSuccess
                            ? "text-[#6EE7B7] font-semibold"
                            : isStep
                            ? "text-[#67E8F9] font-medium"
                            : isWarn
                            ? "text-[#FCD34D]"
                            : "text-[#CBD5E1]"
                        }`}
                      >
                        {logLine}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="px-5 py-3 bg-[#111827] border-t border-[#1F2937] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              {dmsCompleted ? (
                <div className="flex items-center gap-1.5 text-xs text-[#34D399] font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {dmsStepDetail ||
                      (liveStreamMode === "merge"
                        ? "5-Sheet Excel Merge & Email Dispatched Successfully"
                        : liveStreamMode === "email"
                        ? "Email Dispatch Process Completed Successfully"
                        : "DMS Sync Process Completed Successfully")}
                  </span>
                </div>
              ) : dmsError ? (
                <div className="flex items-center gap-1.5 text-xs text-[#F87171] font-semibold">
                  <AlertCircle className="w-4 h-4" />
                  <span>Stream Error: {dmsError}</span>
                </div>
              ) : isDmsRunning ? (
                <div className="flex items-center gap-1.5 text-xs text-[#D8B4FE] font-medium">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C084FC]" />
                  <span>Executing Automation Pipeline ({dmsServerProgress.index}/{dmsServerProgress.total})...</span>
                </div>
              ) : (
                <div className="text-xs text-[#9CA3AF]">Stream idle or closed.</div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs bg-[#1F2937] hover:bg-[#374151] border-[#374151] text-[#E5E7EB] flex"
                onClick={() => handleLaunchLiveStream(liveStreamMode, liveStreamTarget || undefined)}
                disabled={isDmsRunning}
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                Re-Run Stream
              </Button>

              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs bg-[#1F2937] hover:bg-[#374151] border-[#374151] text-[#E5E7EB] flex"
                onClick={handleCopyLogs}
              >
                <Copy className="w-3.5 h-3.5 mr-1" />
                Copy Full Log
              </Button>

              <Button
                size="sm"
                className={`h-8 text-xs text-white font-bold px-4 ${
                  liveStreamMode === "merge"
                    ? "bg-[#059669] hover:bg-[#047857]"
                    : liveStreamMode === "email"
                    ? "bg-[#2563EB] hover:bg-[#1D4ED8]"
                    : "bg-[#9333EA] hover:bg-[#7E22CE]"
                }`}
                onClick={() => {
                  cleanupDmsStream();
                  setIsDmsModalOpen(false);
                }}
              >
                Close Stream
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* HashloaderComponent from Templates */}
      <HashloaderComponent isLoading={isLoading} />
    </div>
  );
}
