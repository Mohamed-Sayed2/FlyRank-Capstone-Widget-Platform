"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import {
  LayoutDashboard,
  Boxes,
  MessageSquare,
  Mail,
  CheckCircle2,
  XCircle,
  Download,
  RefreshCw,
  LogOut,
  Activity,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";

export default function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("flyrank_token");

      if (!token) {
        setError(
          "No authentication token found. Please login first."
        );
        return;
      }

      const response = await axios.get(
        `${API_URL}/dashboard`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setDashboard(response.data.data);
    } catch (err) {
      console.error(err);

      setError(
        err.response?.data?.message ||
          "Failed to load dashboard"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  function logout() {
    localStorage.removeItem("flyrank_token");
    window.location.reload();
  }

  function exportCSV(widgetId) {
    const token = localStorage.getItem("flyrank_token");

    const url = `${API_URL}/widgets/${widgetId}/submissions/export`;

    const link = document.createElement("a");

    link.href = url;

    /*
      We cannot directly attach Authorization
      to an <a>, so fetch the CSV first.
    */

    fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Export failed");
        }

        return response.blob();
      })
      .then((blob) => {
        const downloadUrl =
          window.URL.createObjectURL(blob);

        link.href = downloadUrl;
        link.download = "flyrank-submissions.csv";

        document.body.appendChild(link);
        link.click();

        link.remove();

        window.URL.revokeObjectURL(downloadUrl);
      })
      .catch((err) => {
        console.error(err);
        alert("Failed to export CSV");
      });
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="flex items-center gap-3">
          <RefreshCw className="animate-spin" size={22} />
          Loading dashboard...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-red-500/20 bg-red-500/10 p-6">
          <div className="flex items-center gap-3 text-red-400 mb-3">
            <XCircle size={24} />
            <h2 className="font-semibold">
              Dashboard Error
            </h2>
          </div>

          <p className="text-slate-300 text-sm">
            {error}
          </p>

          <button
            onClick={loadDashboard}
            className="mt-5 w-full rounded-xl bg-white text-black py-3 font-medium hover:bg-slate-200"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const stats = dashboard?.stats || {};
  const emails = dashboard?.emails || {};
  const submissions =
    dashboard?.recentSubmissions || [];
  const widgets = dashboard?.widgets || [];

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="flex min-h-screen">

        {/* Sidebar */}

        <aside className="hidden md:flex w-64 border-r border-white/10 bg-slate-950 p-5 flex-col">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center font-bold">
              F
            </div>

            <div>
              <h1 className="font-bold text-lg">
                FlyRank
              </h1>

              <p className="text-xs text-slate-500">
                Widget Platform
              </p>
            </div>
          </div>

          <nav className="space-y-2">
            <NavItem
              icon={<LayoutDashboard size={18} />}
              label="Dashboard"
              active
            />

            <NavItem
              icon={<Boxes size={18} />}
              label="Widgets"
            />

            <NavItem
              icon={<MessageSquare size={18} />}
              label="Submissions"
            />

            <NavItem
              icon={<Activity size={18} />}
              label="Analytics"
            />
          </nav>

          <div className="mt-auto">
            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:text-white hover:bg-white/5"
            >
              <LogOut size={18} />
              Logout
            </button>
          </div>
        </aside>

        {/* Main */}

        <main className="flex-1 p-5 md:p-8">

          {/* Header */}

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold">
                Dashboard
              </h1>

              <p className="text-slate-400 mt-1">
                Overview of your FlyRank widgets
              </p>
            </div>

            <button
              onClick={loadDashboard}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 hover:bg-white/5"
            >
              <RefreshCw size={17} />
              Refresh
            </button>
          </div>

          {/* Stats */}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">

            <StatCard
              title="Widgets"
              value={stats.widgets || 0}
              icon={<Boxes size={20} />}
            />

            <StatCard
              title="Submissions"
              value={stats.submissions || 0}
              icon={<MessageSquare size={20} />}
            />

            <StatCard
              title="Emails Sent"
              value={emails.success || 0}
              icon={<CheckCircle2 size={20} />}
            />

            <StatCard
              title="Failed Emails"
              value={emails.failed || 0}
              icon={<XCircle size={20} />}
            />

          </div>

          {/* Secondary Stats */}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <p className="text-slate-400 text-sm">
                Today's Submissions
              </p>

              <p className="text-3xl font-bold mt-2">
                {stats.todaySubmissions || 0}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <p className="text-slate-400 text-sm">
                Last 7 Days
              </p>

              <p className="text-3xl font-bold mt-2">
                {stats.last7DaysSubmissions || 0}
              </p>
            </div>

          </div>

          {/* Content */}

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

            {/* Recent Submissions */}

            <section className="xl:col-span-2 rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">

              <div className="p-6 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold text-lg">
                    Recent Submissions
                  </h2>

                  <p className="text-sm text-slate-500 mt-1">
                    Latest form submissions
                  </p>
                </div>
              </div>

              {submissions.length === 0 ? (
                <div className="p-10 text-center text-slate-500">
                  No submissions yet.
                </div>
              ) : (
                <div className="divide-y divide-white/5">

                  {submissions.map((submission) => {

                    const event =
                      submission.events?.[0];

                    const name =
                      submission.data?.name ||
                      "Unknown";

                    const email =
                      submission.data?.email ||
                      "-";

                    return (
                      <div
                        key={submission.id}
                        className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-white/[0.02]"
                      >

                        <div className="min-w-0">

                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                              <MessageSquare size={16} />
                            </div>

                            <div>
                              <p className="font-medium">
                                {name}
                              </p>

                              <p className="text-sm text-slate-500 truncate">
                                {email}
                              </p>
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 mt-3">
                            {new Date(
                              submission.createdAt
                            ).toLocaleString()}
                          </p>

                        </div>

                        <div className="flex items-center gap-3">

                          <span
                            className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                              event?.status ===
                              "SUCCESS"
                                ? "bg-emerald-500/10 text-emerald-400"
                                : event?.status ===
                                  "FAILED"
                                ? "bg-red-500/10 text-red-400"
                                : "bg-yellow-500/10 text-yellow-400"
                            }`}
                          >
                            {event?.status ||
                              "PENDING"}
                          </span>

                        </div>

                      </div>
                    );
                  })}

                </div>
              )}

            </section>

            {/* Widgets */}

            <section className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">

              <div className="p-6 border-b border-white/10">
                <h2 className="font-semibold text-lg">
                  Your Widgets
                </h2>

                <p className="text-sm text-slate-500 mt-1">
                  Manage your widgets
                </p>
              </div>

              <div className="p-4 space-y-3">

                {widgets.length === 0 ? (
                  <p className="text-center text-slate-500 py-8">
                    No widgets found.
                  </p>
                ) : (
                  widgets.map((widget) => (
                    <div
                      key={widget.id}
                      className="rounded-xl border border-white/10 p-4"
                    >

                      <div className="flex items-start justify-between gap-3">

                        <div>
                          <p className="font-medium">
                            {widget.title}
                          </p>

                          <p className="text-xs text-slate-500 mt-1">
                            {widget.type}
                          </p>
                        </div>

                        <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-full">
                          {widget.status}
                        </span>

                      </div>

                      <button
                        onClick={() =>
                          exportCSV(widget.id)
                        }
                        className="mt-4 w-full flex items-center justify-center gap-2 rounded-lg border border-white/10 py-2 text-sm hover:bg-white/5"
                      >
                        <Download size={15} />
                        Export CSV
                      </button>

                    </div>
                  ))
                )}

              </div>

            </section>

          </div>

        </main>
      </div>
    </div>
  );
}

function NavItem({
  icon,
  label,
  active = false,
}) {
  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 rounded-xl ${
        active
          ? "bg-white text-black"
          : "text-slate-400 hover:text-white hover:bg-white/5"
      }`}
    >
      {icon}
      <span className="text-sm font-medium">
        {label}
      </span>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-center justify-between">
        <p className="text-slate-400 text-sm">
          {title}
        </p>

        <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
          {icon}
        </div>
      </div>

      <p className="text-3xl font-bold mt-4">
        {value}
      </p>
    </div>
  );
}