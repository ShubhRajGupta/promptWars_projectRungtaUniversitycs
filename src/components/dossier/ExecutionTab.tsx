import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  TRACEABILITY_STATUSES,
  type BlueprintDossier,
  type HumanApprovals,
  type TraceabilityStatus,
} from '../../../shared/schemas';

const STATUS_LABELS: Record<TraceabilityStatus, string> = {
  not_started: 'Not Started',
  planned: 'Planned',
  in_progress: 'In Progress',
  implemented: 'Implemented',
  verified: 'Verified',
  evidence_attached: 'Evidence Attached',
};

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

interface ExecutionTabProps {
  dossier: BlueprintDossier;
  approvals: HumanApprovals;
  onCommitApprovals: (updater: (prev: HumanApprovals) => HumanApprovals) => void;
}

export const ExecutionTab: React.FC<ExecutionTabProps> = ({
  dossier,
  approvals,
  onCommitApprovals,
}) => {
  const [taskPriorityFilter, setTaskPriorityFilter] = useState<'All' | 'P0' | 'P1' | 'P2'>('All');

  const filteredTasks = useMemo(() => {
    if (taskPriorityFilter === 'All') return dossier.executionPlan.tasks;
    return dossier.executionPlan.tasks.filter((t) => t.priority === taskPriorityFilter);
  }, [dossier.executionPlan.tasks, taskPriorityFilter]);

  const handleExportBacklogCsv = () => {
    const header = [
      'Task ID',
      'Milestone',
      'Title',
      'Priority',
      'Complexity',
      'Owner',
      'Dependencies',
      'Status',
      'Acceptance Criteria',
    ];
    const rows = dossier.executionPlan.tasks.map((t) => [
      t.id,
      t.milestoneId,
      t.title,
      t.priority,
      t.complexity,
      t.ownerRole,
      t.dependencies.join('; '),
      STATUS_LABELS[approvals.taskStatuses?.[t.id] || 'planned'],
      t.acceptanceCriteria,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dossier.canonicalBrief.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'buildpilot'}-backlog.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      id="panel-execution"
      role="tabpanel"
      aria-labelledby="tab-execution"
      className="space-y-6"
    >
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#0F172A]">Critical Path Sequence</h2>
        <ol className="space-y-2 text-sm text-[#0F172A]">
          {dossier.executionPlan.criticalPath.map((step, idx) => (
            <li key={idx} className="flex items-baseline gap-3">
              <span className="text-xs font-mono tabular-nums font-semibold text-[#1D4ED8]">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <h2 className="text-sm font-semibold text-[#0F172A]">Milestones</h2>
        </div>
        <div className="divide-y divide-[#E2E8F0]">
          {dossier.executionPlan.milestones.map((m) => (
            <div key={m.id} className="p-5 grid grid-cols-1 md:grid-cols-[180px_1fr] gap-4">
              <div className="space-y-0.5">
                <div className="text-xs font-mono font-semibold text-[#1D4ED8]">{m.id}</div>
                <div className="text-sm font-semibold text-[#0F172A]">{m.name}</div>
                <div className="text-xs text-[#475569]">{m.window}</div>
              </div>
              <div className="space-y-1.5">
                <p className="text-sm text-[#334155]">{m.objective}</p>
                <p className="text-xs text-[#475569]">
                  Deliverables: {m.deliverables.join(' · ')}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-6 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Prioritized Implementation Backlog</h2>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportBacklogCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Backlog CSV
            </button>
            <div role="group" aria-label="Filter tasks by priority" className="flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-md">
              {(['All', 'P0', 'P1', 'P2'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTaskPriorityFilter(p)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    taskPriorityFilter === p
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#475569]">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-4">Task & Acceptance Criteria</th>
                <th className="py-2.5 px-4">Priority / Size</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4">Progress Status</th>
                <th className="py-2.5 px-4">Depends On</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredTasks.map((task) => {
                const currentStatus = approvals.taskStatuses?.[task.id] || 'planned';
                return (
                  <tr key={task.id} className="align-top">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#1D4ED8] whitespace-nowrap">
                      {task.id}
                      <div className="text-[#64748B] font-normal">{task.milestoneId}</div>
                    </td>
                    <td className="py-3.5 px-4 space-y-1">
                      <div className="font-medium text-[#0F172A]">{task.title}</div>
                      <div className="text-xs text-[#475569]">
                        Acceptance: {task.acceptanceCriteria}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono whitespace-nowrap">
                      <span
                        className={
                          task.priority === 'P0'
                            ? 'font-semibold text-[#B91C1C]'
                            : 'font-medium text-[#475569]'
                        }
                      >
                        {task.priority}
                      </span>
                      <span className="text-[#64748B]"> / {task.complexity}</span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#334155] whitespace-nowrap">
                      {task.ownerRole}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <label htmlFor={`task-status-${task.id}`} className="sr-only">
                        Status for {task.id}
                      </label>
                      <select
                        id={`task-status-${task.id}`}
                        value={currentStatus}
                        onChange={(e) =>
                          onCommitApprovals((prev) => ({
                            ...prev,
                            taskStatuses: {
                              ...(prev.taskStatuses || {}),
                              [task.id]: e.target.value as TraceabilityStatus,
                            },
                          }))
                        }
                        className="px-2 py-1 text-xs bg-white border border-[#CBD5E1] rounded text-[#0F172A]"
                      >
                        {TRACEABILITY_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {task.dependencies.length > 0 ? task.dependencies.join(', ') : 'None'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
