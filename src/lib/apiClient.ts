import type {
  ArtifactFile,
  BlueprintDossier,
  ProjectBrief,
  StageSummary,
  StreamEvent,
  WorkspaceRecord,
} from '../../shared/schemas';

export interface DemoResponse {
  isDemoFixture: true;
  notice: string;
  workspace: WorkspaceRecord;
  dossier: BlueprintDossier;
  stageSummaries: StageSummary[];
}

export async function fetchDemoWorkspace(): Promise<DemoResponse> {
  const response = await fetch('/api/v1/demo', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error('Unable to load Demo Workspace fixture.');
  }
  return (await response.json()) as DemoResponse;
}

export interface StreamRunParams {
  workspaceId?: string;
  brief: ProjectBrief;
  idToken?: string | null;
  signal?: AbortSignal;
  onEvent: (event: StreamEvent) => void;
}

/**
 * Streams structured SSE progress events from POST /api/v1/runs/stream using Fetch Streams.
 */
export async function streamBlueprintRun(params: StreamRunParams): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (params.idToken) {
    headers.Authorization = `Bearer ${params.idToken}`;
  }

  const response = await fetch('/api/v1/runs/stream', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      workspaceId: params.workspaceId,
      brief: params.brief,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable in this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() || '';

    for (const block of blocks) {
      const dataLines = block
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim());
      if (dataLines.length === 0) continue;
      const payload = dataLines.join('\n');
      try {
        const parsed = JSON.parse(payload) as StreamEvent;
        params.onEvent(parsed);
      } catch {
        // ignore malformed partial heartbeat frames
      }
    }
  }
}

/**
 * Downloads the verified 7-file Submission Pack ZIP from POST /api/v1/export.
 */
export async function downloadSubmissionZip(
  workspaceTitle: string,
  artifacts: ArtifactFile[]
): Promise<string> {
  const response = await fetch('/api/v1/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ workspaceTitle, artifacts }),
  });

  if (!response.ok) {
    let message = 'Failed to build submission pack ZIP.';
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) message = errBody.error.message;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || 'buildpilot-submission-pack.zip';

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return filename;
}
