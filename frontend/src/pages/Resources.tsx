import { Link, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { FileText, Download, Search, Loader2, Calendar } from "lucide-react";
import { getDocuments } from "../services/ai/aiService";
import { getResources, type Resource } from "../services/resourceService";

const Resources = () => {
  const [params] = useSearchParams();
  const courseId = params.get("course");
  const [availableDocumentIds, setAvailableDocumentIds] = useState<Set<string>>(new Set());
  const [resources, setResources] = useState<Resource[]>([]);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const fetchResources = async () => {
      setLoading(true);
      setError("");
      try {
        setResources(await getResources(courseId, controller.signal));
      } catch {
        if (!controller.signal.aborted) setError("Unable to load resources. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void fetchResources();
    return () => controller.abort();
  }, [courseId]);

  useEffect(() => {
    const controller = new AbortController();
    void getDocuments(controller.signal).then(response => {
      if (!controller.signal.aborted) setAvailableDocumentIds(new Set(response.documents.map(
        (document: { document_id: string }) => document.document_id
      )));
    }).catch(() => { /* Resource viewing stays available if the tutor is offline. */ });
    return () => controller.abort();
  }, []);

  const filteredResources = resources.filter((resource) => {
    const matchesSearch = [
      resource.title,
      resource.description || "",
      resource.course.title,
      resource.course.code,
      resource.fileName,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesType =
      selectedType === "ALL" || resource.type === selectedType;

    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">
          {courseId && !loading && !error && resources[0] ? resources[0].course.title : "Study Resources"}
        </h1>
        <p className="mt-2 text-sm text-gray-400">
          {courseId ? "Browse materials for this course." : "Browse notes, assignments, presentations, and question papers."}
        </p>
      </div>

      {courseId && (
        <Link to="/resources" className="block w-fit text-sm text-violet-300 hover:underline">View all resources</Link>
      )}

      {courseId && !loading && !error && resources.some(resource => resource.aiDocument && availableDocumentIds.has(resource.aiDocument.id)) && (
        <Link
          to={`/ai-assistant?course=${encodeURIComponent(courseId)}`}
          className="inline-block rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium text-white hover:bg-violet-500"
        >
          Ask this course
        </Link>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex flex-1 items-center gap-3 rounded-xl border border-white/10 bg-[#111827] px-4 py-3">
          <Search className="h-5 w-5 text-gray-400" />
          <input
            aria-label="Search resources"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search resources or courses..."
            className="w-full bg-transparent text-sm text-white outline-none"
          />
        </div>

        <select
          aria-label="Resource category"
          value={selectedType}
          onChange={(event) => setSelectedType(event.target.value)}
          className="rounded-xl border border-white/10 bg-[#111827] px-4 py-3 text-sm text-white outline-none"
        >
          <option value="ALL">All Categories</option>
          <option value="PDF">PDF</option>
          <option value="PPT">Presentation</option>
          <option value="NOTES">Notes</option>
          <option value="ASSIGNMENT">Assignment</option>
          <option value="QUESTION_PAPER">Question Paper</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

      {loading && (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
        </div>
      )}

      {error && (
        <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </p>
      )}

      {!loading && !error && filteredResources.length === 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#111827] p-12 text-center">
          <FileText className="mx-auto mb-4 h-12 w-12 text-gray-500" />
          <h2 className="font-semibold text-white">
            No resources found
          </h2>
          <p className="mt-2 text-sm text-gray-400">
            Try changing your search or category filter.
          </p>
        </div>
      )}

      {!loading && !error && filteredResources.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredResources.map((resource) => (
            <div
              key={resource.id}
              className="rounded-2xl border border-white/10 bg-[#111827] p-6 transition hover:border-violet-500/40"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="rounded-xl bg-violet-500/15 p-3">
                  <FileText className="h-6 w-6 text-violet-400" />
                </div>

                <span className="rounded-lg bg-blue-500/10 px-3 py-1 text-xs text-blue-400">
                  {resource.type.replace("_", " ")}
                </span>
              </div>

              <h2 className="text-lg font-semibold text-white">
                {resource.title}
              </h2>

              <p className="mt-2 text-sm text-gray-400">
                {resource.description || "No description available."}
              </p>

              <div className="mt-4 space-y-2 text-xs text-gray-500">
                <p>Course: {resource.course.title}</p>
                <p>Code: {resource.course.code}</p>
                <p>Uploaded by: {resource.uploader.name}</p>
                <p className="flex items-center gap-2">
                  <Calendar className="h-3 w-3" />
                  {new Date(resource.createdAt).toLocaleDateString()}
                </p>
              </div>

              <a
                href={resource.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-violet-500"
              >
                <Download className="h-4 w-4" />
                View / Download
              </a>
              {resource.aiDocument && availableDocumentIds.has(resource.aiDocument.id) && (
                <Link
                  to={`/ai-assistant?document=${resource.aiDocument.id}`}
                  className="mt-3 block rounded-xl border border-violet-500/40 px-4 py-3 text-center text-sm text-violet-300 hover:bg-violet-500/10"
                >
                  Ask this PDF
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Resources;
