export function parsePagination(query = {}, options = {}) {
  const defaultLimit = options.defaultLimit || 20;
  const maxLimit = options.maxLimit || 100;
  const defaultSortBy = options.defaultSortBy || "displayOrder";
  const defaultSortOrder = options.defaultSortOrder || "asc";
  const allowedSortFields = options.allowedSortFields || [
    "displayOrder",
    "createdAt",
    "updatedAt",
    "publishedAt",
    "title",
    "name",
  ];

  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const requestedLimit = parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(Math.max(1, requestedLimit), maxLimit);
  const skip = (page - 1) * limit;

  const sortBy = allowedSortFields.includes(query.sortBy)
    ? query.sortBy
    : defaultSortBy;
  const sortOrder =
    String(query.sortOrder || defaultSortOrder).toLowerCase() === "desc"
      ? -1
      : 1;

  const sort = { [sortBy]: sortOrder };
  if (sortBy !== "createdAt") {
    sort.createdAt = -1;
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";

  return { page, limit, skip, sort, sortBy, sortOrder: sortOrder === -1 ? "desc" : "asc", search };
}

export function buildPaginationMeta({ total, page, limit }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
