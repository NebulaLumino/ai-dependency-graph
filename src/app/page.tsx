"use client";

import { useState, useCallback } from "react";
import {
  ReactFlow,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  MarkerType,
} from "@xyflow/react";
import type { Node, Edge } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

interface ParsedService {
  name: string;
  type: "api" | "database" | "cache" | "queue" | "frontend" | "service" | "external";
  x: number;
  y: number;
}

const TYPE_COLORS: Record<string, string> = {
  api: "#3b82f6",
  database: "#8b5cf6",
  cache: "#f59e0b",
  queue: "#10b981",
  frontend: "#ec4899",
  service: "#06b6d4",
  external: "#6b7280",
};

const TYPE_EMOJI: Record<string, string> = {
  api: "🌐",
  database: "🗄️",
  cache: "⚡",
  queue: "📨",
  frontend: "🖥️",
  service: "🔧",
  external: "🔗",
};

function inferType(name: string): ParsedService["type"] {
  const n = name.toLowerCase();
  if (n.includes("db") || n.includes("database") || n.includes("postgres") || n.includes("mysql") || n.includes("mongo")) return "database";
  if (n.includes("redis") || n.includes("cache")) return "cache";
  if (n.includes("queue") || n.includes("kafka") || n.includes("rabbit") || n.includes("sqs")) return "queue";
  if (n.includes("web") || n.includes("frontend") || n.includes("ui")) return "frontend";
  if (n.includes("external") || n.includes("third") || n.includes("payment")) return "external";
  if (n.includes("api") || n.includes("gateway")) return "api";
  return "service";
}

function parseServices(input: string): { nodes: Node[]; edges: Edge[] } {
  const lines = input.split("\n").filter(l => l.trim());
  const services: string[] = [];
  const relations: { from: string; to: string }[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    // Format: "A depends on B, C"
    const depMatch = trimmed.match(/^(.+?)\s+(?:depends?\s+on|->|→)\s+(.+)$/i);
    if (depMatch) {
      const from = depMatch[1].trim();
      const toStr = depMatch[2].trim();
      if (!services.includes(from)) services.push(from);
      const targets = toStr.split(/[,，&]\s*/).map(s => s.trim()).filter(Boolean);
      for (const t of targets) {
        if (!services.includes(t)) services.push(t);
        relations.push({ from, to: t });
      }
    } else {
      // Single service name
      const name = trimmed.replace(/^[-*•]\s*/, "");
      if (name && !services.includes(name)) services.push(name);
    }
  }

  // Position nodes in a circle
  const radius = Math.max(200, services.length * 50);
  const nodes: Node[] = services.map((name, i) => {
    const angle = (2 * Math.PI * i) / services.length;
    const x = 400 + radius * Math.cos(angle);
    const y = 300 + radius * Math.sin(angle);
    const type = inferType(name);
    return {
      id: name,
      position: { x, y },
      data: { label: `${TYPE_EMOJI[type]} ${name}` },
      style: {
        background: TYPE_COLORS[type],
        color: "white",
        border: "none",
        borderRadius: "12px",
        padding: "10px 16px",
        fontSize: "13px",
        fontWeight: 600,
        boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
      },
    };
  });

  const edges: Edge[] = relations.map((r, i) => ({
    id: `e-${i}`,
    source: r.from,
    target: r.to,
    markerEnd: { type: MarkerType.ArrowClosed, width: 15, height: 15, color: "#94a3b8" },
    style: { stroke: "#94a3b8", strokeWidth: 2 },
    animated: false,
  }));

  return { nodes, edges };
}

function renderMarkdown(text: string) {
  return text.split("\n").map((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("## ")) return <h2 key={i} className="text-xl font-bold text-white mt-7 mb-3">{trimmed.replace("## ","")}</h2>;
    if (trimmed.startsWith("### ")) return <h3 key={i} className="text-base font-bold text-amber-300 mt-4 mb-2">{trimmed.replace("### ","")}</h3>;
    if (trimmed.startsWith("- ")) return <li key={i} className="text-slate-300 text-sm ml-4 mb-1 list-disc">{trimmed.replace("- ","")}</li>;
    if (/^\d+\.\s/.test(trimmed)) return <li key={i} className="text-slate-300 text-sm ml-4 mb-1">{trimmed.replace(/^\d+\.\s/,"")}</li>;
    if (trimmed === "") return <div key={i} className="h-2" />;
    return <p key={i} className="text-slate-300 text-sm leading-relaxed mb-1">{trimmed}</p>;
  });
}

export default function Home() {
  const [input, setInput] = useState("");
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [showGraph, setShowGraph] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [done, setDone] = useState(false);

  const showVisualization = useCallback(() => {
    if (!input.trim()) { setError("Enter services and dependencies."); return; }
    setError("");
    const { nodes: n, edges: e } = parseServices(input);
    setNodes(n as never[]);
    setEdges(e as never[]);
    setShowGraph(true);
  }, [input, setNodes, setEdges]);

  const generate = async () => {
    if (!input.trim()) { setError("Enter services and dependencies."); return; }
    setLoading(true); setError(""); setResult(""); setDone(false);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Generation failed."); return; }
      setResult(data.result); setDone(true);
    } catch { setError("Failed to connect."); }
    finally { setLoading(false); }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-purple-950">
      <header className="border-b border-white/10 sticky top-0 z-10 bg-slate-950/80 backdrop-blur">
        <div className="max-w-4xl mx-auto px-6 py-5 flex items-center gap-3">
          <span className="text-3xl">🔗</span>
          <div>
            <h1 className="text-xl font-bold text-white">Dependency Graph Visualizer</h1>
            <p className="text-xs text-slate-400">Parse dependencies · Visualize graph · AI analysis · DeepSeek</p>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold text-white">Visualize Service Dependencies 🔗</h2>
          <p className="text-slate-400 text-sm max-w-md mx-auto mt-1">Describe services and their dependencies to generate an interactive graph and AI-powered analysis.</p>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-5">
          <div>
            <label className="text-white font-semibold text-sm block mb-2">🔗 Services & Dependencies *</label>
            <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={6}
              placeholder={'api-gateway depends on auth-service, user-service\nauth-service depends on database, redis-cache\nuser-service depends on database\npayment-service depends on external payment-gateway\nredis-cache depends on database'}
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none" />
          </div>

          <div className="flex gap-3">
            <button onClick={showVisualization}
              className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-3 rounded-xl transition-all">
              Visualize Graph 🔗
            </button>
            <button onClick={generate} disabled={loading}
              className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 disabled:from-slate-600 disabled:to-slate-600 text-white font-bold py-3 rounded-xl transition-all">
              {loading ? "Analyzing..." : "AI Analysis 🤖"}
            </button>
          </div>

          {error && <div className="bg-red-900/30 border border-red-500/30 rounded-xl px-4 py-3 text-red-300 text-sm">{error}</div>}
        </div>

        {showGraph && nodes.length > 0 && (
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-white font-bold">📊 Dependency Graph</h3>
              <div className="flex gap-3 text-xs text-slate-400">
                <span>🌐 API</span><span>🗄️ DB</span><span>⚡ Cache</span><span>📨 Queue</span><span>🖥️ Frontend</span>
              </div>
            </div>
            <div style={{ height: 400 }}>
              <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
                fitView className="bg-slate-900">
                <Background />
                <Controls />
              </ReactFlow>
            </div>
          </div>
        )}

        {done && result && (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
            <h3 className="text-white font-bold text-lg">🤖 AI Analysis</h3>
            <div className="space-y-1">{renderMarkdown(result)}</div>
          </div>
        )}
      </div>
    </main>
  );
}
