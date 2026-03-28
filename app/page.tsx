"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  BookOpen,
  Headphones,
  GraduationCap,
  Search,
  Sparkles,
  SlidersHorizontal,
  Star,
} from "lucide-react";

type ResourceType = "Guideline" | "Paper" | "Podcast" | "Course";

type Resource = {
  title: string;
  type: ResourceType;
  tags: string[];
  summary: string;
  score: number;
};

type SearchHistoryItem = {
  query: string;
  top_match: string;
  score: number;
};

const resourceSeed = [
  {
    title: "Shoulder assessment guideline",
    type: "Guideline" as const,
    tags: ["shoulder", "assessment", "msk"],
    summary:
      "Overview of shoulder assessment, red flags, and first-line clinical decisions.",
  },
  {
    title: "Clinical reasoning in MSK practice",
    type: "Paper" as const,
    tags: ["reasoning", "msk", "reflection"],
    summary:
      "How to structure reasoning, avoid bias, and reflect on decisions.",
  },
  {
    title: "Podcast: managing uncertainty in cases",
    type: "Podcast" as const,
    tags: ["uncertainty", "reasoning", "reflection"],
    summary:
      "A practical discussion about thinking aloud and choosing next steps.",
  },
  {
    title: "Best practice update: tendinopathy management",
    type: "Guideline" as const,
    tags: ["tendon", "exercise", "education"],
    summary:
      "Current evidence for loading, education, and what to avoid overusing.",
  },
  {
    title: "Course: reflective practice for clinicians",
    type: "Course" as const,
    tags: ["cpd", "reflection", "portfolio"],
    summary:
      "Short course on reflective writing, learning needs, and CPD capture.",
  },
  {
    title: "Journal club: pain science and patient education",
    type: "Paper" as const,
    tags: ["pain", "education", "communication"],
    summary:
      "Key concepts for explaining pain and improving patient conversations.",
  },
];

const typeIcon: Record<ResourceType, typeof BookOpen> = {
  Guideline: BookOpen,
  Paper: GraduationCap,
  Podcast: Headphones,
  Course: Sparkles,
};

function tokenize(text: string) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function scoreResource(query: string, resource: Omit<Resource, "score">) {
  const q = tokenize(query);
  if (q.length === 0) return 0;

  const haystack = `${resource.title} ${resource.summary} ${resource.tags.join(" ")}`.toLowerCase();
  let score = 10;

  for (const token of q) {
    if (haystack.includes(token)) score += 14;
  }

  for (const tag of resource.tags) {
    if (q.some((token) => tag.includes(token) || token.includes(tag))) {
      score += 10;
    }
  }

  if (
    q.some((token) =>
      ["reasoning", "reflection", "cpd", "learning", "portfolio"].includes(token)
    )
  ) {
    if (
      resource.tags.includes("reflection") ||
      resource.tags.includes("cpd") ||
      resource.tags.includes("portfolio")
    ) {
      score += 12;
    }
  }

  return Math.min(100, score);
}

export default function Page() {
  const [query, setQuery] = useState(
    "I do not know how to assess shoulder pain well"
  );
  const [filterType, setFilterType] = useState<ResourceType | "All">("All");
  const [savedNotes, setSavedNotes] = useState<string[]>([
    "Clinical reasoning in MSK practice",
    "Podcast: managing uncertainty in cases",
  ]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);

  useEffect(() => {
    const loadSearchHistory = async () => {
      const { data, error } = await supabase
        .from("search_history")
        .select("query, top_match, score")
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) {
        console.error("Could not load search history:", error.message);
        return;
      }

      if (data) {
        setSearchHistory(data as SearchHistoryItem[]);
      }
    };

    loadSearchHistory();
  }, []);

  const results = useMemo(() => {
    return resourceSeed
      .map((resource) => ({
        ...resource,
        score: scoreResource(query, resource),
      }))
      .filter((resource) => filterType === "All" || resource.type === filterType)
      .sort((a, b) => b.score - a.score);
  }, [query, filterType]);

  const topMatch = results[0];
  const strongMatches = results.filter((r) => r.score >= 60).length;
  const totalResources = results.length;
  const notesThisWeek = savedNotes.length;

  const addTopMatchToNotes = () => {
    if (!topMatch) return;

    setSavedNotes((prev) =>
      prev.includes(topMatch.title) ? prev : [topMatch.title, ...prev]
    );
  };

  const saveSearch = async () => {
    if (!query.trim() || !topMatch) return;

    const record: SearchHistoryItem = {
      query,
      top_match: topMatch.title,
      score: topMatch.score,
    };

    setSearchHistory((prev) => [record, ...prev].slice(0, 10));

    const { error } = await supabase.from("search_history").insert(record);

    if (error) {
      console.error("Could not save search:", error.message);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
        <header className="mb-6 flex flex-col gap-4 rounded-3xl border bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
              <Sparkles className="h-3.5 w-3.5" /> Learning gap dashboard
            </div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Find what you do not know, then match it to the best reading
            </h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-600 md:text-base">
              Type a learning need, rank your library, and keep the dashboard
              ready for clinical reflection, CPD, and signposting.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-sm">
            <SummaryCard label="Strong matches" value={strongMatches} />
            <SummaryCard label="Resources" value={totalResources} />
            <SummaryCard label="Saved notes" value={notesThisWeek} />
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="space-y-6">
            <div className="rounded-3xl border bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Search className="h-4 w-4" /> Learning need input
              </div>

              <label
                htmlFor="learning-need"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                What do you not know yet?
              </label>
              <textarea
                id="learning-need"
                name="learning-need"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Example: I am not confident assessing shoulder pain or choosing the next best reading"
                className="min-h-32 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              />

              <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <SlidersHorizontal className="h-4 w-4" />
                  Filter resource type
                </div>

                <div className="flex flex-wrap gap-2">
                  {(["All", "Guideline", "Paper", "Podcast", "Course"] as const).map(
                    (type) => (
                      <button
                        key={type}
                        onClick={() => setFilterType(type)}
                        className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                          filterType === type
                            ? "border-sky-600 bg-sky-600 text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {type}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {results.map((resource) => {
                const Icon = typeIcon[resource.type];

                return (
                  <article
                    key={resource.title}
                    className="rounded-3xl border bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-semibold leading-tight">
                              {resource.title}
                            </h2>
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                              {resource.type}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            {resource.summary}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs uppercase tracking-wide text-slate-400">
                          Score
                        </div>
                        <div className="text-3xl font-semibold">
                          {resource.score}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {resource.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <aside className="space-y-6">
            <div className="rounded-3xl border bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Star className="h-4 w-4" /> Top recommendation
              </div>

              <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                  Best match
                </div>
                <div className="mt-2 text-xl font-semibold">
                  {topMatch ? topMatch.title : "No match yet"}
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  {topMatch
                    ? "This matches because it shares the strongest keywords and topic tags with your learning need."
                    : "Type a learning need to see ranked matches here."}
                </p>

                {topMatch ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={addTopMatchToNotes}
                      className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                    >
                      Save to notes
                    </button>
                    <button
                      onClick={saveSearch}
                      className="rounded-full border px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Save search
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <MiniMetric label="Top score" value={topMatch?.score ?? 0} />
                <MiniMetric label="Saved notes" value={savedNotes.length} />
              </div>
            </div>

            <div className="rounded-3xl border bg-white p-5 shadow-sm">
              <div className="mb-4 text-sm font-semibold text-slate-700">
                Search history
              </div>

              <div className="space-y-3">
                {searchHistory.length === 0 ? (
                  <div className="text-sm text-slate-500">No searches yet.</div>
                ) : (
                  searchHistory.map((item, index) => (
                    <div
                      key={`${item.query}-${index}`}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm"
                    >
                      <div className="font-medium">{item.query}</div>
                      <div className="text-slate-600">
                        {item.top_match} · Score {item.score}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-3xl border bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <BookOpen className="h-4 w-4" /> Saved picks
              </div>

              <div className="space-y-3">
                {savedNotes.map((note, index) => (
                  <div
                    key={`${note}-${index}`}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700"
                  >
                    {note}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border bg-white p-5 shadow-sm">
              <div className="mb-4 text-sm font-semibold text-slate-700">
                Dashboard next steps
              </div>
              <ul className="space-y-3 text-sm leading-6 text-slate-600">
                <li>• paste your real library into the resource list</li>
                <li>• add tags for topic, body area, and learning theme</li>
                <li>• save top matches into notes or CPD summaries</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border bg-slate-50 px-3 py-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border bg-slate-50 p-3">
      <div className="text-xs uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
