import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  MessageSquare,
  Clock,
  Coins,
  RefreshCw,
} from "lucide-react";
import { api } from "../services/api";
import type { AnalyticsSummary } from "../types";

export function AnalyticsView() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [range, setRange] = useState<"all" | "7d" | "today">("all");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api.getAnalyticsSummary());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredDaily = useMemo(() => {
    if (!data) return [];
    if (range === "all") return data.daily_usage;
    const todayStr = new Date().toISOString().slice(0, 10);
    if (range === "today") return data.daily_usage.filter((d) => d.date === todayStr);
    const cutoff = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    return data.daily_usage.filter((d) => d.date >= cutoff);
  }, [data, range]);

  if (loading) {
    return (
      <div className="flex-1 h-full overflow-y-auto bg-[#F8F7FF] p-6 sm:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="h-8 w-56 rounded-xl bg-[#E9E2FF]/50 animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <div key={n} className="h-24 rounded-2xl bg-[#FFFFFF] border border-[#E9E6F2] animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#D85F72] bg-[#F8F7FF]">
        {error || "No analytics available"}
      </div>
    );
  }

  const maxDailyMessages = Math.max(1, ...filteredDaily.map((d) => d.messages));
  const maxFeatureCount = Math.max(1, ...data.feature_usage.map((f) => f.count));

  const kpis = [
    { label: "Conversations", value: data.total_conversations, icon: MessageSquare, accent: "text-[#5B44B8]" },
    { label: "Total Messages", value: data.total_messages, icon: BarChart3, accent: "text-[#2E5D9F]" },
    { label: "Avg Latency", value: `${data.avg_response_time_ms} ms`, icon: Clock, accent: "text-[#5B44B8]" },
    { label: "Tokens Used", value: data.total_tokens.toLocaleString(), icon: Coins, accent: "text-[#2E5D9F]" },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[#F8F7FF] p-6 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pl-10 lg:pl-0">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#27243A]">
              Intelligence at a glance.
            </h1>
            <p className="text-xs sm:text-sm text-[#65627A] mt-1">
              Real-time metrics computed strictly from recorded conversations, tokens, and agent runs.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] p-1">
              {(["all", "7d", "today"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium uppercase transition ${
                    range === r
                      ? "bg-[#E9E2FF] text-[#3F2A87]"
                      : "text-[#65627A] hover:text-[#27243A]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-xs font-medium text-[#27243A] hover:bg-[#F5F3FC] transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-4"
              >
                <div className="flex items-center justify-between text-xs text-[#65627A] mb-2">
                  <span>{k.label}</span>
                  <Icon className={`w-4 h-4 ${k.accent}`} />
                </div>
                <div className="text-2xl font-semibold text-[#27243A]">{k.value}</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-5">
            <h3 className="text-sm font-semibold text-[#27243A] mb-4">
              Usage & Token Consumption Over Time
            </h3>
            {filteredDaily.length === 0 ? (
              <p className="text-xs text-[#65627A] py-10 text-center">
                No recorded activity in this date range.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredDaily.map((d) => (
                  <div
                    key={d.date}
                    title={`${d.date}: ${d.messages} messages, ${d.tokens} tokens, $${d.cost_usd.toFixed(4)}`}
                    className="space-y-1.5 group"
                  >
                    <div className="flex justify-between text-xs text-[#65627A]">
                      <span className="font-mono text-[#27243A]">{d.date}</span>
                      <span>
                        {d.messages} msgs · {d.tokens.toLocaleString()} tok
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F0EEFA] overflow-hidden">
                      <div
                        className="h-full rounded-full aether-pastel-gradient transition-all duration-300"
                        style={{ width: `${Math.max(4, (d.messages / maxDailyMessages) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] p-5">
            <h3 className="text-sm font-semibold text-[#27243A] mb-4">
              Feature & Tool Distribution
            </h3>
            {data.feature_usage.length === 0 ? (
              <p className="text-xs text-[#65627A] py-10 text-center">
                No feature usage recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.feature_usage.map((f) => (
                  <div key={f.feature} title={`${f.feature}: ${f.count} events`} className="space-y-1.5">
                    <div className="flex justify-between text-xs text-[#65627A]">
                      <span className="font-mono text-[#27243A]">{f.feature}</span>
                      <span>{f.count}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F0EEFA] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#8BB8F0]"
                        style={{ width: `${Math.max(4, (f.count / maxFeatureCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
