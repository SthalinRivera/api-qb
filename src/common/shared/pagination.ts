import { BadRequestException } from '@nestjs/common';
import type { PaginatedResult } from '../interfaces/paginated-result.interface';

export function paginationParams(query: { page?: unknown; limit?: unknown } = {}) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);
  if (Array.isArray(query.page) || Array.isArray(query.limit) || !Number.isSafeInteger(page) || page < 1 ||
    !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger((page - 1) * limit))
    throw new BadRequestException('page debe ser un entero positivo y limit debe estar entre 1 y 100.');
  return { page, limit, skip: (page - 1) * limit, take: limit };
}

export async function paginate<T>(
  query: { page?: unknown; limit?: unknown } | undefined,
  findMany: (range: { skip: number; take: number }) => PromiseLike<T[]>,
  count: () => PromiseLike<number>,
): Promise<PaginatedResult<T>> {
  const { page, limit, skip, take } = paginationParams(query);
  const [data, total] = await Promise.all([findMany({ skip, take }), count()]);
  return { data, total, page, limit };
}

/** Colecciones derivadas (reportes y relaciones) ya filtradas por el servicio. */
export function paginateCollection<T>(data: T[], query: { page?: unknown; limit?: unknown }) {
  const { page, limit, skip } = paginationParams(query);
  return { data: data.slice(skip, skip + limit), total: data.length, page, limit };
}
