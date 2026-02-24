"use client";

import { useState, FormEvent } from "react";

interface AuditItem {
  label: string;
  status: "pass" | "fail" | "warning";
  value: string;
  recommendation?: string;
}

interface AuditCategory {
  name: string;
  score: number;
  items: AuditItem[];
}

interface AuditResult {
  url: string;
  overallScore: number;
  categories: AuditCategory[];
  scannedAt: string;
}

function ScoreCircle({ score, size = 120, label }: { score: number; size?: number; label?: string }) {
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? "#22c55e" : score >= 50 ? "#f59e0b" : "#ef4444";

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 100 100" className="transform -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#1f2937" strokeWidth="8" />
        <circle
          cx="50" cy="50" r={radius} fill="none"
          stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="animate-score-fill transition-all duration-1000"
          style={{ strokeDashoffset: offset }}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center" style={{ width: size, height: size }}>
        <span className="text-3xl font-bold" style={{ color }}>{score}</span>
        <span className="text-xs text-gray-400">/100</span>
      </div>
      {label && <span className="text-sm text-gray-400 mt-1">{label}</span>}
    </div>
  );
}

function StatusBadge({ status }: { status: "pass" | "fail" | "warning" }) {
  const config = {
    pass: { bg: "bg-green-500/10", text: "text-green-400", icon: "✓", label: "Pass" },
    warning: { bg: "bg-yellow-500/10", text: "text-yellow-400", icon: "⚠", label: "Warning" },
    fail: { bg: "bg-red-500/10", text: "text-red-400", icon: "✗", label: "Fail" },
  };
  const c = config[status];
  return (
    <span className={`${c.bg} ${c.text} px-2 py-0.5 rounded text-xs font-medium inline-flex items-center gap-1`}>
      {c.icon} {c.label}
    </span>
  );
}

function CategoryCard({ category, index }: { category: AuditCategory; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const color = category.score >= 80 ? "border-green-500/30" : category.score >= 50 ? "border-yellow-500/30" : "border-red-500/30";
  const icons: Record<string, string> = {
    "SEO": "🔍",
    "Social Media": "📱",
    "Tech Stack": "⚙️",
    "Ads Readiness": "📊",
    "Content Quality": "📝",
    "Mobile Friendliness": "📲",
  };

  return (
    <div
      className={`animate-fade-in-up border ${color} bg-[#111] rounded-xl p-6 cursor-pointer hover:bg-[#161616] transition-colors`}
      style={{ animationDelay: `${index * 100}ms`, animationFillMode: "both" }}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{icons[category.name] || "📋"}</span>
          <h3 className="text-lg font-semibold">{category.name}</h3>
        </div>
        <div className="relative">
          <ScoreCircle score={category.score} size={64} />
        </div>
      </div>

      <div className="flex gap-2 mb-3">
        {(["pass", "fail", "warning"] as const).map((s) => {
          const count = category.items.filter((i) => i.status === s).length;
          return count > 0 ? (
            <span key={s} className="text-xs text-gray-500">
              {count} {s === "pass" ? "✓" : s === "fail" ? "✗" : "⚠"}
            </span>
          ) : null;
        })}
      </div>

      {expanded && (
        <div className="space-y-3 mt-4 border-t border-gray-800 pt-4">
          {category.items.map((item, i) => (
            <div key={i} className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-300">{item.label}</span>
                <StatusBadge status={item.status} />
              </div>
              <p className="text-xs text-gray-500">{item.value}</p>
              {item.recommendation && (
                <p className="text-xs text-blue-400 bg-blue-500/5 rounded px-3 py-2 mt-1">
                  💡 {item.recommendation}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="text-xs text-gray-600 mt-2 text-right">
        {expanded ? "Click to collapse ▲" : "Click to expand ▼"}
      </div>
    </div>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
      } else {
        setResult(data);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen">
      {/* Header */}
      <nav className="border-b border-gray-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <a href="/" className="text-xl font-bold">
            <span className="text-[#0047FF]">Nodefy</span> Audit
          </a>
          <div className="flex gap-6 text-sm text-gray-400">
            <a href="#tool" className="hover:text-white transition-colors">Tool</a>
            <a href="/about" className="hover:text-white transition-colors">Over Nodefy</a>
            <a href="https://nodefy.nl" target="_blank" rel="noopener" className="text-[#0047FF] hover:text-blue-400 transition-colors">
              nodefy.nl →
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="px-6 pt-20 pb-16 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="inline-block px-4 py-1.5 rounded-full bg-[#0047FF]/10 text-[#0047FF] text-sm font-medium mb-6">
            Gratis Marketing Audit
          </div>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            Weet jij hoe je website
            <br />
            <span className="text-[#0047FF]">écht presteert?</span>
          </h1>
          <p className="text-gray-400 text-lg mb-10 max-w-2xl mx-auto">
            Voer je URL in en krijg binnen 30 seconden een complete analyse van je SEO, social media, tech stack, ads tracking en meer.
          </p>

          <form onSubmit={handleSubmit} id="tool" className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://jouwwebsite.nl"
              className="flex-1 px-5 py-4 bg-[#111] border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#0047FF] focus:ring-1 focus:ring-[#0047FF] transition-all"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !url.trim()}
              className="px-8 py-4 bg-[#0047FF] hover:bg-[#0035cc] disabled:bg-gray-700 disabled:cursor-not-allowed rounded-xl font-semibold transition-colors whitespace-nowrap"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                  </svg>
                  Scanning...
                </span>
              ) : (
                "Start Audit →"
              )}
            </button>
          </form>

          {error && (
            <div className="mt-6 text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-6 py-4 max-w-xl mx-auto">
              {error}
            </div>
          )}
        </div>
      </section>

      {/* Features (shown when no result) */}
      {!result && !loading && (
        <section className="px-6 pb-20">
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: "🔍", title: "SEO Analyse", desc: "Meta tags, headings, sitemap, robots.txt en meer" },
              { icon: "📊", title: "Ads & Tracking", desc: "Google Analytics, Meta Pixel, GTM detectie" },
              { icon: "📱", title: "Social & Mobile", desc: "Open Graph, social links, responsive design" },
            ].map((f, i) => (
              <div key={i} className="bg-[#111] border border-gray-800 rounded-xl p-6 text-center">
                <div className="text-3xl mb-3">{f.icon}</div>
                <h3 className="font-semibold mb-2">{f.title}</h3>
                <p className="text-sm text-gray-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Loading */}
      {loading && (
        <section className="px-6 pb-20">
          <div className="max-w-2xl mx-auto text-center">
            <div className="inline-block">
              <svg className="animate-spin h-16 w-16 text-[#0047FF]" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
            </div>
            <p className="text-gray-400 mt-6">Website wordt geanalyseerd...</p>
            <div className="flex flex-wrap justify-center gap-3 mt-4 text-xs text-gray-600">
              {["SEO", "Social Media", "Tech Stack", "Ads Tracking", "Content", "Mobile"].map((s) => (
                <span key={s} className="bg-[#111] px-3 py-1 rounded-full">{s}</span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Results */}
      {result && (
        <section className="px-6 pb-20">
          <div className="max-w-4xl mx-auto">
            {/* Overall Score */}
            <div className="text-center mb-12 animate-fade-in-up">
              <p className="text-sm text-gray-400 mb-4">Overall Score voor</p>
              <p className="text-[#0047FF] font-mono text-sm mb-6">{result.url}</p>
              <div className="relative inline-block">
                <ScoreCircle score={result.overallScore} size={160} />
              </div>
              <p className="text-gray-400 text-sm mt-4">
                Gescand op {new Date(result.scannedAt).toLocaleString("nl-NL")}
              </p>
            </div>

            {/* Category Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
              {result.categories.map((cat, i) => (
                <CategoryCard key={cat.name} category={cat} index={i} />
              ))}
            </div>

            {/* CTA */}
            <div className="bg-gradient-to-r from-[#0047FF]/20 to-[#0047FF]/5 border border-[#0047FF]/30 rounded-2xl p-8 text-center animate-fade-in-up" style={{ animationDelay: "600ms", animationFillMode: "both" }}>
              <h2 className="text-2xl font-bold mb-3">Wil je deze punten laten fixen?</h2>
              <p className="text-gray-400 mb-6 max-w-lg mx-auto">
                Ons team helpt je met SEO, advertenties, social media en meer. Neem vrijblijvend contact op voor een gratis strategiegesprek.
              </p>
              <a
                href="https://nodefy.nl/contact"
                target="_blank"
                rel="noopener"
                className="inline-block px-8 py-4 bg-[#0047FF] hover:bg-[#0035cc] rounded-xl font-semibold transition-colors"
              >
                Neem contact op met Nodefy →
              </a>
            </div>

            {/* Scan again */}
            <div className="text-center mt-8">
              <button
                onClick={() => { setResult(null); setUrl(""); }}
                className="text-gray-400 hover:text-white text-sm transition-colors"
              >
                ← Scan een andere website
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-gray-800 px-6 py-8">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-gray-500">
          <div>
            Powered by <a href="https://nodefy.nl" target="_blank" rel="noopener" className="text-[#0047FF] hover:text-blue-400">Nodefy</a> — Digital Marketing Bureau
          </div>
          <div>© {new Date().getFullYear()} Nodefy. Alle rechten voorbehouden.</div>
        </div>
      </footer>
    </main>
  );
}
