import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';

const userSelect = { id: true, name: true, email: true };

export class CommentService {
  static async getComments(formId: string) {
    return prisma.formComment.findMany({
      where: { formId },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: userSelect },
        replies: {
          orderBy: { createdAt: 'asc' },
          include: { user: { select: userSelect } }
        }
      }
    });
  }

  static async createComment(
    formId: string,
    userId: string,
    data: { content: string; position?: { x: number; y: number } | null; elementId?: string }
  ) {
    return prisma.formComment.create({
      data: {
        formId,
        userId,
        content: data.content,
        position: data.position ?? undefined,
        elementId: data.elementId
      },
      include: {
        user: { select: userSelect },
        replies: { include: { user: { select: userSelect } } }
      }
    });
  }

  static async addReply(formId: string, commentId: string, userId: string, content: string) {
    const comment = await prisma.formComment.findUnique({ where: { id: commentId } });
    if (!comment || comment.formId !== formId) {
      throw new AppError('Comment not found', 404);
    }

    await prisma.formCommentReply.create({
      data: { commentId, userId, content }
    });

    return prisma.formComment.findUnique({
      where: { id: commentId },
      include: {
        user: { select: userSelect },
        replies: { orderBy: { createdAt: 'asc' }, include: { user: { select: userSelect } } }
      }
    });
  }

  static async toggleResolve(formId: string, commentId: string) {
    const comment = await prisma.formComment.findUnique({ where: { id: commentId } });
    if (!comment || comment.formId !== formId) {
      throw new AppError('Comment not found', 404);
    }

    return prisma.formComment.update({
      where: { id: commentId },
      data: { isResolved: !comment.isResolved },
      include: {
        user: { select: userSelect },
        replies: { orderBy: { createdAt: 'asc' }, include: { user: { select: userSelect } } }
      }
    });
  }

  static async deleteComment(formId: string, commentId: string, userId: string, canManage: boolean) {
    const comment = await prisma.formComment.findUnique({ where: { id: commentId } });
    if (!comment || comment.formId !== formId) {
      throw new AppError('Comment not found', 404);
    }
    if (comment.userId !== userId && !canManage) {
      throw new AppError('You can only delete your own comments', 403);
    }

    await prisma.formComment.delete({ where: { id: commentId } });
  }
}
