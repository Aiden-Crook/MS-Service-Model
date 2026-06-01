import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { runPipeline, type FullDocumentMapping } from '@aiproduct/pipeline';
import { prisma } from '../db/prisma.js';
import { resolveMappingPathForJob } from '../config/mapping.js';
import { OUTPUT_DIR } from '../config/paths.js';
import { AUDIT_ACTIONS } from '../lib/auditActions.js';
import { recordAuditEvent } from './audit.js';
import { createAsposeRenderer } from './asposeRenderer.js';

export async function runJobAsync(
  jobId: string,
  customMapping?: FullDocumentMapping,
): Promise<void> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { source: true, template: true },
  });

  if (!job) return;

  await prisma.job.update({
    where: { id: jobId },
    data: { status: 'RUNNING', boardColumn: 'IN_PROGRESS' },
  });

  await recordAuditEvent({
    tenantId: job.tenantId,
    userId: job.createdById ?? undefined,
    action: AUDIT_ACTIONS.JOB_STARTED,
    entityType: 'job',
    entityId: job.id,
    summary: `Started transformation: ${job.source.name} → ${job.template.name}`,
    metadata: {
      sourceDocumentId: job.sourceDocumentId,
      templateDocumentId: job.templateDocumentId,
      sourceName: job.source.name,
      templateName: job.template.name,
    },
  });

  const outputFilename =
    job.outputFilename ?? `job-${jobId.slice(0, 8)}-filled.docx`;
  const outputPath = path.join(OUTPUT_DIR, outputFilename);
  const mappingPath = outputPath.replace(/\.docx$/i, '.mapping.json');

  const { path: fixtureMappingPath, label: mappingLabel } = resolveMappingPathForJob({
    filename: job.source.filename,
    name: job.source.name,
  });

  try {
    const asposeUrl = process.env.ASPOSE_RENDER_SERVICE_URL;

    await runPipeline({
      sourcePath: job.source.storagePath,
      templatePath: job.template.storagePath,
      outputPath,
      mappingPath: customMapping ? undefined : fixtureMappingPath,
      mappingData: customMapping,
      renderFn: asposeUrl ? createAsposeRenderer(asposeUrl) : undefined,
    });

    const mappingRaw = await readFile(mappingPath, 'utf8');
    const report = JSON.parse(mappingRaw) as {
      slots?: unknown;
      mapping?: unknown;
      mapper?: string;
    };

    const fullMapping = report.mapping as Record<string, unknown> | undefined;
    const slotValues =
      fullMapping && typeof fullMapping === 'object' && 'slots' in fullMapping
        ? (fullMapping.slots as object)
        : fullMapping;

    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: 'COMPLETED',
        boardColumn: 'REVIEW',
        completedAt: new Date(),
        mapper: customMapping ? 'ExtractorReview' : (report.mapper ?? mappingLabel),
        slotsJson: (report.slots as object) ?? undefined,
        mappingJson: (fullMapping as object) ?? customMapping ?? undefined,
        outputFilename,
        outputPath,
        error: null,
      },
    });

    await recordAuditEvent({
      tenantId: job.tenantId,
      userId: job.createdById ?? undefined,
      action: AUDIT_ACTIONS.JOB_COMPLETED,
      entityType: 'job',
      entityId: job.id,
      summary: `Completed transformation: ${job.source.name} → ${job.template.name}`,
      metadata: {
        outputFilename,
        mapper: customMapping ? 'ExtractorReview' : (report.mapper ?? mappingLabel),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: 'FAILED',
        boardColumn: 'BACKLOG',
        completedAt: new Date(),
        error: message,
      },
    });

    await recordAuditEvent({
      tenantId: job.tenantId,
      userId: job.createdById ?? undefined,
      action: AUDIT_ACTIONS.JOB_FAILED,
      entityType: 'job',
      entityId: job.id,
      summary: `Transformation failed: ${job.source.name} → ${job.template.name}`,
      metadata: { error: message },
    });
  }
}
