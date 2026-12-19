"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  BrainCircuit,
  CheckCircle,
  Cpu,
  Eye,
  EyeOff,
  Github,
  Save,
  Wrench,
} from "lucide-react";
import NavBar from "../components/NavBar";
import PageFooter from "../components/PageFooter";
import {
  getAccessToken,
  getHindsightStatus,
  getUserPreferences,
  saveUserPreferences,
  updateRuntimeGitHub,
  updateRuntimeHindsight,
  updateRuntimeLLM,
  updateRuntimeTerraform,
} from "../lib/apis";

interface LLMConfig {
  provider: "openai" | "anthropic" | "google";
  api_key: string;
  base_url: string;
  model_name: string;
  temperature: number;
  max_retries: number;
}

interface GitHubConfig {
  github_token: string;
  github_repo: string;
}

interface TerraformConfig {
  terraform_token: string;
  terraform_workspace: string;
}

interface HindsightConfig {
  enabled: boolean;
  base_url: string;
  api_key: string;
  bank_id: string;
  recall_budget: "low" | "mid" | "high";
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

const PROVIDER_PRESETS: Record<
  LLMConfig["provider"],
  { defaultModel: string; modelOptions: string[] }
> = {
  openai: {
    defaultModel: "gpt-4o",
    modelOptions: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o3-mini"],
  },
  anthropic: {
    defaultModel: "claude-3-5-sonnet-20241022",
    modelOptions: [
      "claude-3-5-sonnet-20241022",
      "claude-3-5-haiku-20241022",
      "claude-3-opus-20240229",
    ],
  },
  google: {
    defaultModel: "gemini-3.5-flash-lite",
    modelOptions: [
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite-preview",
      "gemini-flash-lite-latest",
      "gemini-3-flash-preview",
      "gemini-3.5-flash",
      "gemini-3.1-pro-preview",
    ],
  },
};

function defaultLLM(): LLMConfig {
  return {
    provider: "openai",
    api_key: "",
    base_url: "",
    model_name: "gpt-4o",
    temperature: 0,
    max_retries: 1,
  };
}

function SecretInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 pr-10 text-xs font-mono text-chrome placeholder:text-chrome-dim/50 focus:outline-none focus:border-holo transition-colors"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-chrome-dim hover:text-holo"
      >
        {show ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [llm, setLLM] = useState<LLMConfig>(defaultLLM());
  const [github, setGitHub] = useState<GitHubConfig>({
    github_token: "",
    github_repo: "",
  });
  const [terraform, setTerraform] = useState<TerraformConfig>({
    terraform_token: "",
    terraform_workspace: "",
  });
  const [hindsight, setHindsight] = useState<HindsightConfig>({
    enabled: true,
    base_url: "https://api.hindsight.ai",
    api_key: "",
    bank_id: "sentinel-mesh-sre",
    recall_budget: "mid",
  });
  const [llmStatus, setLLMStatus] = useState<SaveStatus>("idle");
  const [githubStatus, setGithubStatus] = useState<SaveStatus>("idle");
  const [terraformStatus, setTerraformStatus] = useState<SaveStatus>("idle");
  const [hindsightStatus, setHindsightStatus] = useState<SaveStatus>("idle");
  const [hindsightCheckMsg, setHindsightCheckMsg] = useState<string | null>(null);
  const [customModel, setCustomModel] = useState("");

  useEffect(() => {
    try {
      const savedLlm = localStorage.getItem("sentinel_mesh_llm_config");
      if (savedLlm) setLLM((prev) => ({ ...prev, ...JSON.parse(savedLlm) }));
      const savedGh = localStorage.getItem("sentinel_mesh_github_config");
      if (savedGh) setGitHub((prev) => ({ ...prev, ...JSON.parse(savedGh) }));
      const savedTf = localStorage.getItem("sentinel_mesh_terraform_config");
      if (savedTf)
        setTerraform((prev) => ({ ...prev, ...JSON.parse(savedTf) }));
      const savedHs = localStorage.getItem("sentinel_mesh_hindsight_config");
      if (savedHs)
        setHindsight((prev) => ({ ...prev, ...JSON.parse(savedHs) }));
    } catch {
      // ignore storage errors
    }

    if (getAccessToken()) {
      getUserPreferences()
        .then((prefs) => {
          if (prefs.llm) setLLM((p) => ({ ...p, ...(prefs.llm as LLMConfig) }));
          if (prefs.github)
            setGitHub((p) => ({ ...p, ...(prefs.github as GitHubConfig) }));
          if (prefs.terraform)
            setTerraform((p) => ({
              ...p,
              ...(prefs.terraform as TerraformConfig),
            }));
          if (prefs.hindsight)
            setHindsight((p) => ({
              ...p,
              ...(prefs.hindsight as HindsightConfig),
            }));
        })
        .catch(() => {});
    }
  }, []);

  async function persistAllIfAuthed(
    nextLlm: LLMConfig,
    nextGh: GitHubConfig,
    nextTf: TerraformConfig,
    nextHs: HindsightConfig,
  ) {
    if (!getAccessToken()) return;
    const resolvedLlm = {
      ...nextLlm,
      model_name: customModel.trim() || nextLlm.model_name,
    };
    await saveUserPreferences({
      llm: resolvedLlm as unknown as Record<string, unknown>,
      github: nextGh as unknown as Record<string, unknown>,
      terraform: nextTf as unknown as Record<string, unknown>,
      hindsight: nextHs as unknown as Record<string, unknown>,
    });
  }

  async function handleSaveLLM() {
    setLLMStatus("saving");
    const effective = { ...llm, model_name: customModel.trim() || llm.model_name };
    try {
      localStorage.setItem(
        "sentinel_mesh_llm_config",
        JSON.stringify(effective),
      );
      await updateRuntimeLLM(effective);
      await persistAllIfAuthed(effective, github, terraform, hindsight);
      setLLMStatus("saved");
    } catch {
      setLLMStatus("error");
    } finally {
      setTimeout(() => setLLMStatus("idle"), 2500);
    }
  }

  async function handleSaveGitHub() {
    setGithubStatus("saving");
    try {
      localStorage.setItem(
        "sentinel_mesh_github_config",
        JSON.stringify(github),
      );
      await updateRuntimeGitHub(github);
      await persistAllIfAuthed(llm, github, terraform, hindsight);
      setGithubStatus("saved");
    } catch {
      setGithubStatus("error");
    } finally {
      setTimeout(() => setGithubStatus("idle"), 2500);
    }
  }

  async function handleSaveTerraform() {
    setTerraformStatus("saving");
    try {
      localStorage.setItem(
        "sentinel_mesh_terraform_config",
        JSON.stringify(terraform),
      );
      await updateRuntimeTerraform(terraform);
      await persistAllIfAuthed(llm, github, terraform, hindsight);
      setTerraformStatus("saved");
    } catch {
      setTerraformStatus("error");
    } finally {
      setTimeout(() => setTerraformStatus("idle"), 2500);
    }
  }

  async function handleSaveHindsight() {
    setHindsightStatus("saving");
    setHindsightCheckMsg(null);
    try {
      localStorage.setItem(
        "sentinel_mesh_hindsight_config",
        JSON.stringify(hindsight),
      );
      await updateRuntimeHindsight(hindsight);
      await persistAllIfAuthed(llm, github, terraform, hindsight);
      const res = await getHindsightStatus();
      setHindsightCheckMsg(res.message);
      setHindsightStatus("saved");
    } catch {
      setHindsightStatus("error");
    } finally {
      setTimeout(() => setHindsightStatus("idle"), 3000);
    }
  }

  const preset = PROVIDER_PRESETS[llm.provider];

  return (
    <div className="min-h-screen flex flex-col">
      <NavBar variant="inner" />

      <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-12 pt-24 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="text-xs font-mono text-holo uppercase tracking-widest mb-2">
            RUNTIME CONFIGURATION
          </div>
          <h1 className="font-display text-3xl font-bold mb-2">
            Neural & MCP Settings
          </h1>
          <p className="text-sm font-sans text-chrome-dim leading-relaxed">
            Switch LLM providers, models, GitHub MCP, and Terraform workspaces
            at runtime without restarting the backend.
          </p>
        </motion.div>

        {/* LLM SECTION */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="border-beam glass-panel rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Cpu size={18} className="text-holo" />
              <h2 className="font-display font-bold text-lg">LLM Provider</h2>
            </div>
            <StatusBadge status={llmStatus} />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(["openai", "anthropic", "google"] as const).map((prov) => (
              <button
                key={prov}
                type="button"
                onClick={() =>
                  setLLM((prev) => ({
                    ...prev,
                    provider: prov,
                    model_name: PROVIDER_PRESETS[prov].defaultModel,
                  }))
                }
                className={`py-2.5 rounded-xl border text-xs font-mono uppercase transition-all ${
                  llm.provider === prov
                    ? "border-holo bg-holo/15 text-holo font-bold shadow-[0_0_14px_rgba(0,240,255,0.2)]"
                    : "border-border-1 bg-surface-2 text-chrome-dim hover:border-border-2"
                }`}
              >
                {prov}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Model Preset
              </label>
              <select
                value={llm.model_name}
                onChange={(e) =>
                  setLLM((p) => ({ ...p, model_name: e.target.value }))
                }
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome focus:outline-none focus:border-holo"
              >
                {preset.modelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Custom Model Override (optional)
              </label>
              <input
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                placeholder="e.g. gpt-4.1 or gemini-2.5-pro"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome placeholder:text-chrome-dim/50 focus:outline-none focus:border-holo"
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                API Key
              </label>
              <SecretInput
                value={llm.api_key}
                onChange={(v) => setLLM((p) => ({ ...p, api_key: v }))}
                placeholder="sk-... / AIza... / sk-ant-..."
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                OpenAI-Compatible Base URL (optional)
              </label>
              <input
                value={llm.base_url}
                onChange={(e) =>
                  setLLM((p) => ({ ...p, base_url: e.target.value }))
                }
                placeholder="https://api.openai.com/v1"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome placeholder:text-chrome-dim/50 focus:outline-none focus:border-holo"
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Temperature ({llm.temperature})
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={llm.temperature}
                onChange={(e) =>
                  setLLM((p) => ({
                    ...p,
                    temperature: parseFloat(e.target.value),
                  }))
                }
                className="w-full accent-holo"
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Max Retries
              </label>
              <input
                type="number"
                min={0}
                max={10}
                value={llm.max_retries}
                onChange={(e) =>
                  setLLM((p) => ({
                    ...p,
                    max_retries: parseInt(e.target.value || "3", 10),
                  }))
                }
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome focus:outline-none focus:border-holo"
              />
            </div>
          </div>

          <button
            onClick={handleSaveLLM}
            className="holo-shimmer futuristic-glow-hover inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-xs hover:scale-[1.02] transition-transform"
          >
            <Save size={14} />
            Apply LLM Settings
          </button>
        </motion.section>

        {/* GITHUB MCP SECTION */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-panel rounded-2xl p-6 space-y-4 border border-border-1"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Github size={18} className="text-plasma" />
              <h2 className="font-display font-bold text-lg">
                GitHub MCP (Repo Scanner)
              </h2>
            </div>
            <StatusBadge status={githubStatus} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                GitHub Personal Access Token
              </label>
              <SecretInput
                value={github.github_token}
                onChange={(v) =>
                  setGitHub((p) => ({ ...p, github_token: v }))
                }
                placeholder="ghp_..."
              />
            </div>
            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Default Repository (owner/repo)
              </label>
              <input
                value={github.github_repo}
                onChange={(e) =>
                  setGitHub((p) => ({ ...p, github_repo: e.target.value }))
                }
                placeholder="org/checkout-service"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome placeholder:text-chrome-dim/50 focus:outline-none focus:border-holo"
              />
            </div>
          </div>

          <button
            onClick={handleSaveGitHub}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-plasma/20 border border-plasma/40 text-plasma font-display font-bold text-xs hover:bg-plasma hover:text-void transition-all"
          >
            <Save size={14} />
            Apply GitHub MCP
          </button>
        </motion.section>

        {/* TERRAFORM MCP SECTION */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="glass-panel rounded-2xl p-6 space-y-4 border border-border-1"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Wrench size={18} className="text-quantum" />
              <h2 className="font-display font-bold text-lg">
                Terraform MCP (IaC Scanner)
              </h2>
            </div>
            <StatusBadge status={terraformStatus} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Terraform Cloud Token
              </label>
              <SecretInput
                value={terraform.terraform_token}
                onChange={(v) =>
                  setTerraform((p) => ({ ...p, terraform_token: v }))
                }
                placeholder="tfe-..."
              />
            </div>
            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Workspace
              </label>
              <input
                value={terraform.terraform_workspace}
                onChange={(e) =>
                  setTerraform((p) => ({
                    ...p,
                    terraform_workspace: e.target.value,
                  }))
                }
                placeholder="prod-us-east"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome placeholder:text-chrome-dim/50 focus:outline-none focus:border-holo"
              />
            </div>
          </div>

          <button
            onClick={handleSaveTerraform}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/20 border border-quantum/40 text-quantum font-display font-bold text-xs hover:bg-quantum hover:text-white transition-all"
          >
            <Save size={14} />
            Apply Terraform MCP
          </button>
        </motion.section>

        {/* HINDSIGHT AGENT MEMORY SECTION */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="border-beam glass-panel rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrainCircuit size={18} className="text-holo" />
              <div>
                <h2 className="font-display font-bold text-lg">
                  Hindsight Agent Memory
                </h2>
                <p className="text-xs font-sans text-chrome-dim">
                  Retain, Recall & Reflect across incidents via Hindsight Cloud
                  or local Docker
                </p>
              </div>
            </div>
            <StatusBadge status={hindsightStatus} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setHindsight((p) => ({
                  ...p,
                  base_url: "https://api.hindsight.ai",
                }))
              }
              className={`px-3 py-1.5 rounded-xl border text-xs font-sans font-medium transition-colors ${
                hindsight.base_url.includes("api.hindsight.ai") ||
                hindsight.base_url.includes("vectorize.io")
                  ? "border-holo bg-holo/15 text-holo"
                  : "border-border-1 bg-surface-2 text-chrome-dim"
              }`}
            >
              Hindsight Cloud
            </button>
            <button
              type="button"
              onClick={() =>
                setHindsight((p) => ({
                  ...p,
                  base_url: "http://localhost:8888",
                }))
              }
              className={`px-3 py-1.5 rounded-xl border text-xs font-sans font-medium transition-colors ${
                hindsight.base_url.includes("localhost")
                  ? "border-plasma bg-plasma/15 text-plasma"
                  : "border-border-1 bg-surface-2 text-chrome-dim"
              }`}
            >
              Local Docker (:8888)
            </button>
            <label className="ml-auto inline-flex items-center gap-2 text-xs font-sans text-chrome-dim cursor-pointer">
              <input
                type="checkbox"
                checked={hindsight.enabled}
                onChange={(e) =>
                  setHindsight((p) => ({ ...p, enabled: e.target.checked }))
                }
                className="accent-holo"
              />
              Enable Hindsight Memory
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Hindsight Base URL
              </label>
              <input
                value={hindsight.base_url}
                onChange={(e) =>
                  setHindsight((p) => ({ ...p, base_url: e.target.value }))
                }
                placeholder="https://api.hindsight.vectorize.io"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome focus:outline-none focus:border-holo"
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Hindsight API Key (hsk_...)
              </label>
              <SecretInput
                value={hindsight.api_key}
                onChange={(v) => setHindsight((p) => ({ ...p, api_key: v }))}
                placeholder="hsk_..."
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                Memory Bank ID
              </label>
              <input
                value={hindsight.bank_id}
                onChange={(e) =>
                  setHindsight((p) => ({ ...p, bank_id: e.target.value }))
                }
                placeholder="sentinel-mesh-sre"
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome focus:outline-none focus:border-holo"
              />
            </div>

            <div>
              <label className="block text-xs font-sans font-medium text-chrome-dim mb-1.5">
                TEMPR Recall Budget
              </label>
              <select
                value={hindsight.recall_budget}
                onChange={(e) =>
                  setHindsight((p) => ({
                    ...p,
                    recall_budget: e.target.value as "low" | "mid" | "high",
                  }))
                }
                className="w-full bg-surface-2 border border-border-1 rounded-xl px-3.5 py-2.5 text-xs font-mono text-chrome focus:outline-none focus:border-holo"
              >
                <option value="low">low (fast)</option>
                <option value="mid">mid (balanced)</option>
                <option value="high">high (deep)</option>
              </select>
            </div>
          </div>

          {hindsightCheckMsg && (
            <div className="p-3 rounded-xl bg-surface-2 border border-border-1 text-xs font-mono text-chrome-dim">
              {hindsightCheckMsg}
            </div>
          )}

          <button
            onClick={handleSaveHindsight}
            className="holo-shimmer futuristic-glow-hover inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-holo to-plasma text-void font-display font-bold text-xs hover:scale-[1.02] transition-transform"
          >
            <Save size={14} />
            Apply & Test Hindsight
          </button>
        </motion.section>
      </main>

      <PageFooter />
    </div>
  );
}

function StatusBadge({ status }: { status: SaveStatus }) {
  if (status === "saved") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono text-plasma">
        <CheckCircle size={13} /> Saved
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono text-ember">
        <AlertCircle size={13} /> Backend unreachable (saved locally)
      </span>
    );
  }
  if (status === "saving") {
    return (
      <span className="text-xs font-mono text-holo animate-pulse">
        Applying...
      </span>
    );
  }
  return null;
}
