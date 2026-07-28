
import { workflowService } from '../workflow.service';
import { prisma } from '../../lib/prisma';
import { jobQueue } from '../../lib/job-queue';
import { workflowQueue } from '../../lib/queue';
import { docGenKernel } from '../../lib/docgen/DocGenKernel';
import { formRepository } from '../../repositories/form.repository';
import { logger } from '../../utils/logger';

// Mock dependencies
jest.mock('../../lib/prisma', () => ({
  prisma: {
    workflowExecution: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn()
    },
    workflow: {
      findUnique: jest.fn()
    }
  }
}));

jest.mock('../../lib/job-queue', () => ({
  jobQueue: {
    add: jest.fn()
  }
}));

// workflow.service.ts actually dispatches async execution via workflowQueue
// (from lib/queue), not the jobQueue import above - that one isn't used by
// the real implementation at all anymore.
jest.mock('../../lib/queue', () => ({
  workflowQueue: {
    add: jest.fn()
  }
}));

jest.mock('../../lib/docgen/DocGenKernel', () => ({
  docGenKernel: {
    generate: jest.fn()
  }
}));

jest.mock('../../repositories/form.repository', () => ({
  formRepository: {
    findSubmissionById: jest.fn(),
    findById: jest.fn()
  }
}));

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }
}));

describe('WorkflowService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('handleGeneratePDF', () => {
    // Note: handleGeneratePDF is private, so we test it via dispatchWorkflow or executeActions 
    // or we cast to any to access private method for unit testing
    const service: any = workflowService;

    it('should catch errors during PDF generation and rethrow as Error', async () => {
      // Setup
      const mockAction = {
        id: 'action-1',
        type: 'pdf_generate',
        config: {
          filename: 'test.pdf',
          content: 'test content'
        }
      };
      
      const mockData = { foo: 'bar' };
      const mockContext = { tenantId: 'tenant-1' };

      // Mock DocGenKernel to throw error
      (docGenKernel.generate as jest.Mock).mockRejectedValue(new Error('PDF Engine Crash'));

      // Execute
      await expect(service.handleGeneratePDF(mockAction, mockData, mockContext))
        .rejects.toThrow('PDF Engine Crash');
        
      // Verify logger was called
      expect(logger.error).toHaveBeenCalledWith('Error generating PDF', expect.any(Error));
    });

    it('should wrap non-Error objects thrown by PdfEngine', async () => {
      // Setup
      const mockAction = {
        id: 'action-1',
        type: 'pdf_generate',
        config: { filename: 'test.pdf' }
      };

      // Mock DocGenKernel to throw a string (simulating bad throw)
      (docGenKernel.generate as jest.Mock).mockRejectedValue('Critical string error');

      // Execute
      await expect(service.handleGeneratePDF(mockAction, {}, {}))
        .rejects.toThrow('PDF Generation failed: Critical string error');
    });
  });

  describe('dispatchWorkflow', () => {
    it('should handle sync workflow errors gracefully', async () => {
      const submissionId = 'sub-1';
      const formEntity = {
        id: 'form-1',
        schema: JSON.stringify({
          workflows: [{
            id: 'wf-1',
            trigger: 'form_submit',
            sync: true,
            actions: [{ type: 'pdf_generate', config: {} }]
          }]
        })
      };

      // Mock finding submission
      (formRepository.findSubmissionById as jest.Mock).mockResolvedValue({
        id: submissionId,
        data: '{}'
      });

      // Mock executeActions to fail via runWorkflowList internal call logic
      // Since runWorkflowList calls executeActions, and we can't easily mock private method,
      // we'll rely on the fact that we fixed handleGeneratePDF to throw a caught error.
      // BUT, dispatchWorkflow has a try/catch block around the sync execution:
      /*
         try {
           // ... execution logic
         } catch (e) {
           logger.warn(...)
         }
      */
      
      // We want to verify that dispatchWorkflow doesn't crash even if sync workflow fails
      
      // Mock runWorkflowList to throw (simulating a crash that propagates up)
      jest.spyOn(workflowService, 'runWorkflowList').mockRejectedValueOnce(new Error('Sync Crash'));

      const result = await workflowService.dispatchWorkflow(submissionId, 'form_submit', {}, formEntity as any);

      expect(result.executed).toBe(true); // Should still proceed to async queue
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Failed to process sync workflows'));
      expect(workflowQueue.add).toHaveBeenCalled(); // Should still queue async workflows
    });
  });
});
