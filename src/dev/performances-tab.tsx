import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  PerformancesLayout,
  ProductionsLayout,
  TheatresLayout,
} from "../config/schemas/filemaker/client";
import { emptyOnNoRecords } from "../lib/data";
import { buildLookups } from "./lookups";
import { NewRecordButton, RecordEditModal } from "./record-edit-modal";
import type { DevFieldGroup } from "./record-edit-modal";

const QUERY_KEY = ["dev-performances-bundle"];

const STATUS_OPTIONS = ["Scheduled", "Cancelled", "Completed"];

const FIELD_GROUPS: DevFieldGroup[] = [
  {
    fields: [
      {
        key: "idProduction",
        kind: "relation",
        label: "Show",
        lookup: "productions",
        span2: true,
      },
      {
        key: "idTheatre",
        kind: "relation",
        label: "Theatre",
        lookup: "theatres",
        span2: true,
      },
      { key: "DatePerformance", kind: "date", label: "Date" },
      { key: "PerformanceNumber", kind: "text", label: "Performance number" },
      { key: "TimeCall", kind: "time", label: "Call time" },
      { key: "TimeCurtain", kind: "time", label: "Curtain time" },
      { key: "Venue", kind: "text", label: "Venue", span2: true },
      {
        key: "Label",
        kind: "text",
        label: "Label (e.g. Opening night)",
        span2: true,
      },
      {
        key: "Status",
        kind: "select",
        label: "Status",
        options: STATUS_OPTIONS,
      },
    ],
  },
  {
    fields: [{ key: "Notes", kind: "textarea", label: "Notes", span2: true }],
  },
];

const fmtDate = (d: string) => {
  if (!d) {
    return "—";
  }
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) {
    return d;
  }
  return dt.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    weekday: "short",
    year: "numeric",
  });
};

const fmtTime = (t: string) => {
  if (!t) {
    return "—";
  }
  const [h, m] = t.split(":");
  const hourNum = Number(h);
  if (Number.isNaN(hourNum) || m === undefined) {
    return t;
  }
  const period = hourNum >= 12 ? "PM" : "AM";
  const hour12 = ((hourNum + 11) % 12) + 1;
  return `${hour12}:${m} ${period}`;
};

export const PerformancesTab = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Sequential — see ScenesTab for why.
  const { data, isLoading, isError, error } = useQuery({
    queryFn: async () => {
      const performances = await emptyOnNoRecords(() =>
        PerformancesLayout.list({
          sort: [
            { fieldName: "DatePerformance", sortOrder: "ascend" },
            { fieldName: "TimeCurtain", sortOrder: "ascend" },
          ],
        })
      );
      const productions = await emptyOnNoRecords(() =>
        ProductionsLayout.list()
      );
      const theatres = await emptyOnNoRecords(() => TheatresLayout.list());
      return {
        performances: performances.data,
        productions: productions.data,
        theatres: theatres.data,
      };
    },
    queryKey: QUERY_KEY,
  });

  const performances = data?.performances ?? [];
  const productionsById = new Map(
    (data?.productions ?? []).map((p) => [p.fieldData.id, p.fieldData.Title])
  );

  const q = search.toLowerCase();
  const filtered = performances.filter((p) => {
    const show = productionsById.get(p.fieldData.idProduction) ?? "";
    return (
      !q ||
      [show, p.fieldData.Venue, p.fieldData.Label, p.fieldData.Status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  });

  const selected = performances.find((p) => p.recordId === selectedRecordId);
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const updateMutation = useMutation({
    mutationFn: ({
      recordId,
      fieldData,
    }: {
      recordId: string;
      fieldData: Record<string, string>;
    }) => PerformancesLayout.update({ fieldData, recordId }),
    onSuccess: refresh,
  });

  const deleteMutation = useMutation({
    mutationFn: (recordId: string) => PerformancesLayout.delete({ recordId }),
    onSuccess: refresh,
  });

  const createMutation = useMutation({
    mutationFn: (fieldData: Record<string, string>) =>
      PerformancesLayout.create({ fieldData }),
    onSuccess: refresh,
  });

  const lookups = buildLookups(data);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by show, venue, label, or status…"
          className="w-full max-w-sm rounded-xl border border-border bg-card px-3.5 py-2 text-base md:text-sm focus:border-navy-500 focus:bg-card focus:outline-none focus:ring-4 focus:ring-orange-500/30"
        />
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            {filtered.length} of {performances.length} records
          </span>
          <NewRecordButton
            label="New performance"
            onClick={() => setCreating(true)}
          />
        </div>
      </div>

      {isLoading && (
        <p className="py-16 text-center text-sm text-muted-foreground">
          Loading performances…
        </p>
      )}
      {isError && (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">
          Failed to load Performances:{" "}
          {error instanceof Error ? error.message : "unknown error"}
        </p>
      )}

      {!isLoading && !isError && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="bg-muted text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Show</th>
                <th className="px-4 py-3">Call</th>
                <th className="px-4 py-3">Curtain</th>
                <th className="px-4 py-3">Venue</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const f = p.fieldData;
                return (
                  <tr
                    key={p.recordId}
                    onClick={() => setSelectedRecordId(p.recordId)}
                    className="cursor-pointer border-t border-border hover:bg-gold-100 transition-colors"
                  >
                    <td className="px-4 py-3 font-semibold">
                      {fmtDate(f.DatePerformance)}
                      {f.Label && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {f.Label}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {f.PerformanceNumber || "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {productionsById.get(f.idProduction) || "Unknown show"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {fmtTime(f.TimeCall)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {fmtTime(f.TimeCurtain)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {f.Venue || "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {f.Status || "—"}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-muted-foreground"
                  >
                    No performances match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <RecordEditModal
          eyebrow="Performance · Performances"
          title={`Performance ${selected.fieldData.PerformanceNumber || ""} — ${
            productionsById.get(selected.fieldData.idProduction) ||
            "Unknown show"
          }`}
          recordId={selected.recordId}
          fieldData={selected.fieldData}
          groups={FIELD_GROUPS}
          lookups={lookups}
          onClose={() => setSelectedRecordId(null)}
          onSave={(fieldData) =>
            updateMutation.mutateAsync({
              fieldData,
              recordId: selected.recordId,
            })
          }
          onDelete={() => deleteMutation.mutateAsync(selected.recordId)}
        />
      )}

      {creating && (
        <RecordEditModal
          eyebrow="Performance · Performances"
          title="New performance"
          groups={FIELD_GROUPS}
          lookups={lookups}
          onClose={() => setCreating(false)}
          onSave={(fieldData) => createMutation.mutateAsync(fieldData)}
        />
      )}
    </section>
  );
};
