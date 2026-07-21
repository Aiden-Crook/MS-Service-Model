import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

export interface PaginationParams {
  page?: number;
  limit?: number;
  cursor?: string;
}

export interface PaginationResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
    nextCursor?: string;
    previousCursor?: string;
  };
}

export interface SortOptions {
  field: string;
  direction: 'asc' | 'desc';
}

export interface FilterOptions {
  field: string;
  operator: 'equals' | 'not' | 'contains' | 'startsWith' | 'endsWith' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'notIn';
  value: any;
}

export class DatabaseUtils {
  static parsePagination(params: PaginationParams): {
    skip?: number;
    take?: number;
    cursor?: { id: string };
  } {
    const { page, limit, cursor } = params;
    const parsed: any = {};

    if (cursor) {
      parsed.cursor = { id: cursor };
      parsed.take = limit || 20;
    } else if (page && limit) {
      const parsedPage = Math.max(1, page);
      const parsedLimit = Math.min(100, Math.max(1, limit));
      parsed.skip = (parsedPage - 1) * parsedLimit;
      parsed.take = parsedLimit;
    } else if (limit) {
      parsed.take = Math.min(100, Math.max(1, limit));
    } else {
      parsed.take = 20;
      parsed.skip = 0;
    }

    return parsed;
  }

  static createPaginationResult<T extends { id: string }>(
    data: T[],
    total: number,
    params: PaginationParams,
    hasMoreData: boolean = false
  ): PaginationResult<T> {
    const page = params.page || 1;
    const limit = params.limit || 20;
    const totalPages = Math.ceil(total / limit);

    const pagination: any = {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages || hasMoreData,
      hasPrevious: page > 1,
    };

    if (hasMoreData && data.length > 0) {
      pagination.nextCursor = (data[data.length - 1] as any).id;
    }

    return { data, pagination };
  }

  static buildPrismaSort(sort?: SortOptions[]): Record<string, 'asc' | 'desc'> {
    if (!sort || sort.length === 0) {
      return { createdAt: 'desc' as const };
    }

    const sortObj: Record<string, 'asc' | 'desc'> = {};
    sort.forEach((s) => {
      sortObj[s.field] = s.direction;
    });

    return sortObj;
  }

  static buildPrismaFilter(filters?: FilterOptions[]): any {
    if (!filters || filters.length === 0) {
      return {};
    }

    const filterObj: any = {};

    filters.forEach((filter) => {
      switch (filter.operator) {
        case 'equals':
          filterObj[filter.field] = filter.value;
          break;
        case 'not':
          filterObj[filter.field] = { not: filter.value };
          break;
        case 'contains':
          filterObj[filter.field] = { contains: filter.value, mode: 'insensitive' };
          break;
        case 'startsWith':
          filterObj[filter.field] = { startsWith: filter.value, mode: 'insensitive' };
          break;
        case 'endsWith':
          filterObj[filter.field] = { endsWith: filter.value, mode: 'insensitive' };
          break;
        case 'gt':
          filterObj[filter.field] = { gt: filter.value };
          break;
        case 'gte':
          filterObj[filter.field] = { gte: filter.value };
          break;
        case 'lt':
          filterObj[filter.field] = { lt: filter.value };
          break;
        case 'lte':
          filterObj[filter.field] = { lte: filter.value };
          break;
        case 'in':
          filterObj[filter.field] = { in: filter.value };
          break;
        case 'notIn':
          filterObj[filter.field] = { notIn: filter.value };
          break;
        default:
          filterObj[filter.field] = filter.value;
      }
    });

    return filterObj;
  }

  static async withTransaction<T>(
    prisma: PrismaClient | any,
    callback: (tx: any) => Promise<T>,
    options?: {
      maxWait?: number;
      timeout?: number;
      isolationLevel?: any;
    }
  ): Promise<T> {
    try {
      const result = await prisma.$transaction(callback, options);
      return result;
    } catch (error) {
      logger.error('Transaction failed', error, { operation: 'database_transaction' });
      throw error;
    }
  }

  static async executeBatch<T>(
    prisma: PrismaClient,
    operations: Array<(tx: any) => Promise<T>>
  ): Promise<T[]> {
    return this.withTransaction(prisma, async (tx) => {
      const results = await Promise.all(operations.map((op) => op(tx)));
      return results;
    });
  }

  static softDeleteFilter(deletedAtField: string = 'deletedAt'): any {
    return {
      [deletedAtField]: null,
    };
  }

  static createQueryHelper<T extends { id: string }>(prisma: PrismaClient, model: string) {
    return {
      async findMany(params: {
        where?: any;
        pagination?: PaginationParams;
        sort?: SortOptions[];
        filters?: FilterOptions[];
        include?: any;
        select?: any;
      }): Promise<PaginationResult<T>> {
        const { where = {}, pagination = {}, sort, filters, include, select } = params;

        const paginationParams = DatabaseUtils.parsePagination(pagination);
        const sortParams = DatabaseUtils.buildPrismaSort(sort);
        const filterParams = DatabaseUtils.buildPrismaFilter(filters);

        const finalWhere = { ...where, ...filterParams };

        const [data, total] = await Promise.all([
          (prisma as any)[model].findMany({
            where: finalWhere,
            ...paginationParams,
            orderBy: sortParams,
            include,
            select,
          }),
          (prisma as any)[model].count({ where: finalWhere }),
        ]);

        const hasMoreData = data.length === paginationParams.take;
        return DatabaseUtils.createPaginationResult(data, total, pagination, hasMoreData);
      },

      async findById(
        id: string,
        options?: { include?: any; select?: any }
      ): Promise<T | null> {
        const result = await (prisma as any)[model].findUnique({
          where: { id },
          ...options,
        });
        return result;
      },

      async create(data: any): Promise<T> {
        return (prisma as any)[model].create({ data });
      },

      async update(id: string, data: any): Promise<T> {
        return (prisma as any)[model].update({
          where: { id },
          data,
        });
      },

      async delete(id: string): Promise<T> {
        return (prisma as any)[model].delete({
          where: { id },
        });
      },

      async softDelete(id: string, deletedAtField: string = 'deletedAt'): Promise<T> {
        return (prisma as any)[model].update({
          where: { id },
          data: { [deletedAtField]: new Date() },
        });
      },

      async restore(id: string, deletedAtField: string = 'deletedAt'): Promise<T> {
        return (prisma as any)[model].update({
          where: { id },
          data: { [deletedAtField]: null },
        });
      },

      async count(where?: any): Promise<number> {
        return (prisma as any)[model].count({ where });
      },

      async exists(id: string): Promise<boolean> {
        const count = await (prisma as any)[model].count({
          where: { id },
        });
        return count > 0;
      },
    };
  }
}

export default DatabaseUtils;
