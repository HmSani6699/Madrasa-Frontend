import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Pure presentational pagination bar backed by server-side API metadata.
 * Receives `{ page, limit, total, totalPages }` directly from backend response.
 */
const PaginationBar = ({ pagination, onPageChange, loading = false }) => {
  if (!pagination) return null;
  const page = Number(pagination.page || 1);
  const limit = Number(pagination.limit || 10);
  const total = Number(pagination.total || 0);
  const totalPages = Math.max(1, Number(pagination.totalPages || 1));

  if (total === 0) return null;

  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 bg-gray-50/70 border-t border-gray-100 text-xs text-gray-600">
      <p>
        Showing <span className="font-bold text-gray-900">{startItem}</span>–
        <span className="font-bold text-gray-900">{endItem}</span> of{" "}
        <span className="font-bold text-gray-900">{total}</span>
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>

        <span className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 font-bold text-gray-800">
          {page} / {totalPages}
        </span>

        <button
          type="button"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default PaginationBar;
