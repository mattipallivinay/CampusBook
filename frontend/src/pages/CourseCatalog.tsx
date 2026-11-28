import { Link, useOutletContext } from "react-router-dom";
import type { UserProfile } from "../services/settingsService";
import { BACKEND_API_URL } from "../config/api";

import { useEffect, useState } from "react";
import { BookOpen, Search, Loader2, CheckCircle } from "lucide-react";
import axios from "axios";

interface Course {
  id: string;
  title: string;
  code: string;
  description: string | null;
  department: string | null;
  semester: number | null;
}

interface Enrollment {
  courseId: string;
}

interface ApiResponse<T> {
  data: T;
}

interface ApiErrorResponse {
  message?: string;
}

const API = BACKEND_API_URL;

const getHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("token")}`,
});

const CourseCatalog = () => {
  const { role } = useOutletContext<UserProfile>();
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrolledIds, setEnrolledIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([
      axios.get<ApiResponse<Course[]>>(`${API}/courses`, {
        headers: getHeaders(),
      }),
      role === "STUDENT" ? axios.get<ApiResponse<Enrollment[]>>(
        `${API}/enrollments/my-courses`,
        { headers: getHeaders() }
      ) : null,
    ])
      .then(([courseResponse, enrollmentResponse]) => {
        if (!active) return;

        setCourses(courseResponse.data.data ?? []);
        setEnrolledIds(
          (enrollmentResponse?.data.data ?? []).map(
            (item) => item.courseId
          )
        );
      })
      .catch((err: unknown) => {
        if (!active) return;

        console.error("Course loading failed:", err);
        setError("Unable to load courses. Please try again.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [role]);

  const handleEnroll = async (courseId: string) => {
    setEnrollingId(courseId);
    setError("");
    setMessage("");

    try {
      await axios.post(
        `${API}/enrollments`,
        { courseId },
        { headers: getHeaders() }
      );

      setEnrolledIds((previous) => [...previous, courseId]);
      setMessage("Successfully enrolled in the course!");
    } catch (err: unknown) {
      const errorMessage = axios.isAxiosError<ApiErrorResponse>(err)
        ? err.response?.data?.message
        : undefined;

      setError(errorMessage || "Enrollment failed.");
    } finally {
      setEnrollingId("");
    }
  };

  const createCourse = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const title = String(values.get("title") ?? "").trim();
    const code = String(values.get("code") ?? "").trim();
    if (!title || !code) {
      setError("Enter a course title and code.");
      return;
    }
    setCreating(true);
    setError("");
    setMessage("");
    try {
      const response = await axios.post<ApiResponse<Course>>(`${API}/courses`, {
        title, code,
        description: String(values.get("description") ?? "").trim() || undefined,
        department: String(values.get("department") ?? "").trim() || undefined,
        semester: values.get("semester") ? Number(values.get("semester")) : undefined,
      }, { headers: getHeaders() });
      setCourses(previous => [response.data.data, ...previous]);
      setSearch("");
      form.reset();
      setMessage("Course created.");
    } catch (error) {
      setError(axios.isAxiosError<ApiErrorResponse>(error)
        ? error.response?.data?.message ?? "Unable to create course."
        : "Unable to create course.");
    } finally {
      setCreating(false);
    }
  };

  const filteredCourses = courses.filter((course) =>
    `${course.title} ${course.code} ${course.department || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">
          Course Catalog
        </h1>
        <p className="mt-2 text-sm text-gray-400">
          {role === "STUDENT" ? "Find and enroll in your subjects." : "Browse courses and open their study resources."}
        </p>
      </div>

      {role === "ADMIN" && (
        <details className="rounded-2xl border border-white/10 bg-slate-900 p-4 sm:p-5">
          <summary className="cursor-pointer font-semibold text-violet-300">Create a course</summary>
          <form onSubmit={createCourse} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-slate-300">Course title
              <input name="title" required className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 p-2 text-white" />
            </label>
            <label className="text-sm text-slate-300">Course code
              <input name="code" required className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 p-2 text-white" />
            </label>
            <label className="text-sm text-slate-300">Department (optional)
              <input name="department" className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 p-2 text-white" />
            </label>
            <label className="text-sm text-slate-300">Description (optional)
              <input name="description" className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 p-2 text-white" />
            </label>
            <label className="text-sm text-slate-300">Semester (optional)
              <input name="semester" type="number" min="1" step="1" className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 p-2 text-white" />
            </label>
            <button disabled={creating} type="submit" className="w-fit rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold disabled:opacity-50">
              {creating ? "Creating…" : "Create course"}
            </button>
          </form>
        </details>
      )}

      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#111827] px-4 py-3">
        <Search className="h-5 w-5 text-gray-400" />
        <input
          aria-label="Search courses"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by course, code or department..."
          className="w-full bg-transparent text-sm text-white outline-none"
        />
      </div>

      {message && (
        <p role="status" className="rounded-xl bg-green-500/10 p-4 text-sm text-green-400">
          {message}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#111827] p-12 text-center">
          <BookOpen className="mx-auto mb-4 h-12 w-12 text-gray-500" />
          <h2 className="font-semibold text-white">
            No courses found
          </h2>
          <p className="mt-2 text-sm text-gray-400">
            Try another search or ask your administrator to add courses.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredCourses.map((course) => {
            const enrolled = enrolledIds.includes(course.id);

            return (
              <div
                key={course.id}
                className="rounded-2xl border border-white/10 bg-[#111827] p-6 transition hover:border-violet-500/40"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="rounded-xl bg-violet-500/15 p-3">
                    <BookOpen className="h-6 w-6 text-violet-400" />
                  </div>

                  {enrolled && (
                    <span className="flex items-center gap-1 text-xs text-green-400">
                      <CheckCircle className="h-4 w-4" />
                      Enrolled
                    </span>
                  )}
                </div>

                <p className="text-xs font-semibold text-violet-400">
                  {course.code}
                </p>

                <h2 className="mt-2 text-lg font-semibold text-white">
                  {course.title}
                </h2>

                <p className="mt-3 min-h-12 text-sm leading-6 text-gray-400">
                  {course.description || "No description available."}
                </p>

                <div className="mt-4 space-y-2 text-xs text-gray-500">
                  <p>
                    Department: {course.department || "Not specified"}
                  </p>
                  <p>
                    Semester: {course.semester ?? "Not specified"}
                  </p>
                </div>

                {enrolled || role !== "STUDENT" ? (
                  <Link to={`/resources?course=${encodeURIComponent(course.id)}`} className="mt-6 block rounded-xl border border-violet-400/40 px-4 py-3 text-center text-sm font-medium text-violet-300 hover:bg-violet-500/10">
                    View course resources
                  </Link>
                ) : <button
                  onClick={() => handleEnroll(course.id)}
                  disabled={Boolean(enrollingId)}
                  className="mt-6 w-full rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {enrollingId === course.id
                    ? "Enrolling..."
                    : "Enroll"}
                </button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CourseCatalog;
