import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  Mail,
  RefreshCw,
  Search,
  CheckCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Inbox,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL;
const PAGE_SIZE = 20;

// Detect mobile / tablet (iOS, Android, iPadOS)
function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || navigator.vendor || window.opera || "";
  return (
    /Android/i.test(ua) ||
    /iPhone|iPad|iPod/i.test(ua) ||
    /IEMobile|Opera Mini/i.test(ua) ||
    (navigator.maxTouchPoints &&
      navigator.maxTouchPoints > 2 &&
      /MacIntel/.test(navigator.platform))
  );
}

// Build the Gmail web compose URL
function buildGmailWebUrl(email) {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: (email.email || email.emailAddress || "").trim(),
    su: email.subject || "",
    body: email.content || "",
  });
  return `https://mail.google.com/mail/u/0/?${params.toString()}`;
}

// Build the Gmail app URL scheme (opens Gmail app with compose pre-filled)
function buildGmailAppUrl(email) {
  const params = new URLSearchParams({
    to: (email.email || email.emailAddress || "").trim(),
    subject: email.subject || "",
    body: email.content || "",
  });
  return `googlegmail://co?${params.toString()}`;
}

// Open Gmail compose — app on mobile, web on desktop.
// On mobile, falls back to web if the app isn't installed.
function openGmailCompose(email) {
  const toAddress = (email.email || email.emailAddress || "").trim();
  if (!toAddress) {
    alert("This record has no email address.");
    return false;
  }

  if (isMobileDevice()) {
    const webUrl = buildGmailWebUrl(email);
    const appUrl = buildGmailAppUrl(email);

    const fallbackTimer = setTimeout(() => {
      window.location.href = webUrl;
    }, 1200);

    const onVisibility = () => {
      if (document.hidden) {
        clearTimeout(fallbackTimer);
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    window.location.href = appUrl;
  } else {
    const webUrl = buildGmailWebUrl(email);
    const tab = window.open(webUrl, "_blank");
    if (!tab) {
      alert("Please allow pop-ups for this website.");
      return false;
    }
  }

  return true;
}

export default function EmailListPage({ status }) {
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sendingId, setSendingId] = useState(null);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
    limit: PAGE_SIZE,
  });

  const [stats, setStats] = useState({ total: 0, applied: 0, pending: 0 });

  const fetchEmails = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/emails`, {
        params: {
          page,
          limit: PAGE_SIZE,
          search: search.trim(),
          status,
        },
      });

      const result = response.data;
      setEmails(result.data || []);
      setPagination({
        total: result.total || 0,
        totalPages: result.totalPages || 0,
        limit: result.limit || PAGE_SIZE,
      });

      if (result.stats) {
        setStats({
          total: result.stats.total || 0,
          applied: result.stats.applied || 0,
          pending: result.stats.pending || 0,
        });
      }
    } catch (error) {
      console.error("Fetch Error:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchEmails, 300);
    return () => clearTimeout(timer);
  }, [page, search, status]);

  useEffect(() => {
    setPage(1);
    setSearch("");
  }, [status]);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API}/emails/stats`);
      setStats(response.data.data);
    } catch (error) {
      console.error("Statistics Error:", error);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  // Shared: mark email as Applied + update local list + refresh stats
  const markAsApplied = async (email) => {
    if (email.status === "Applied") return;

    setSendingId(email._id);
    try {
      const response = await axios.patch(
        `${API}/emails/${email._id}/status`,
        { status: "Applied" }
      );

      if (status === "Not Applied") {
        setEmails((prev) => prev.filter((item) => item._id !== email._id));
      } else {
        setEmails((prev) =>
          prev.map((item) =>
            item._id === email._id ? response.data.data : item
          )
        );
      }

      fetchStats();
    } catch (error) {
      console.error("Status Update Error:", error);
    } finally {
      setSendingId(null);
    }
  };

  // ---- ACTION 1: Gmail button ----
  // Desktop: Gmail web compose (new tab)
  // Mobile:  Gmail app compose
  const handleGmail = async (email) => {
    const opened = openGmailCompose(email);
    if (!opened) return;

    await markAsApplied(email);
  };

  // ---- ACTION 2: Apply button ----
  // Desktop: open applyLink in a new tab
  // Mobile:  open Gmail app compose (email, subject, content pre-filled)
  const handleApplyLink = async (email) => {
    if (isMobileDevice()) {
      // Mobile → Gmail app compose with the same pre-filled fields
      const opened = openGmailCompose(email);
      if (!opened) return;

      await markAsApplied(email);
      return;
    }

    // Desktop → open the job application URL
    const url = (
      email.applyLink ||
      email.applicationUrl ||
      email.url ||
      ""
    ).trim();

    if (!url) {
      alert("This record has no application link.");
      return;
    }

    const safeUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    window.open(safeUrl, "_blank", "noopener,noreferrer");
  };

  const goToPage = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.totalPages && newPage !== page) {
      setPage(newPage);
    }
  };

  const startRecord =
    pagination.total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endRecord = Math.min(page * PAGE_SIZE, pagination.total);

  const getPageNumbers = () => {
    const total = pagination.totalPages;
    const pages = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(total, page + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  };

  const isNotApplied = status === "Not Applied";

  return (
    <>
      <section className="stats">
        <div className="stat-card">
          <div className="stat-icon total">
            <Mail size={22} />
          </div>
          <div>
            <p>Total Emails</p>
            <h2>{stats.total}</h2>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon pending">
            <Clock size={22} />
          </div>
          <div>
            <p>Not Applied</p>
            <h2>{stats.pending}</h2>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon applied">
            <CheckCircle size={22} />
          </div>
          <div>
            <p>Applied</p>
            <h2>{stats.applied}</h2>
          </div>
        </div>
      </section>

      <section className="email-section">
        <div className="table-header">
          <div>
            <h2>{isNotApplied ? "Not Applied Emails" : "Applied Emails"}</h2>
            <p>
              Showing {startRecord}–{endRecord} of {pagination.total} records
            </p>
          </div>

          <div className="filters">
            <div className="search-box">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search emails..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <button
              className="refresh-btn"
              onClick={() => {
                fetchEmails();
                fetchStats();
              }}
              disabled={loading}
            >
              <RefreshCw size={17} />
              Refresh
            </button>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Email Address</th>
                <th>Subject</th>
                <th>Content</th>
                <th>Status</th>
                <th>Created Date</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="empty">
                    <RefreshCw className="spin" size={20} />
                    <p>Loading emails...</p>
                  </td>
                </tr>
              ) : emails.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty">
                    <Inbox size={35} />
                    <p>No emails found</p>
                  </td>
                </tr>
              ) : (
                emails.map((email, index) => (
                  <tr key={email._id}>
                    <td>{(page - 1) * PAGE_SIZE + index + 1}</td>

                    <td className="email-address">
                      {email.email || email.emailAddress}
                    </td>

                    <td className="subject">{email.subject}</td>

                    <td className="content" title={email.content}>
                      {email.content}
                    </td>

                    <td>
                      <span
                        className={`status ${
                          email.status === "Applied"
                            ? "status-applied"
                            : "status-pending"
                        }`}
                      >
                        {email.status}
                      </span>
                    </td>

                    <td>{new Date(email.createdAt).toLocaleDateString()}</td>

                    <td>
                      <div className="action-buttons">
                        {/* Gmail button:
                            Desktop → Gmail web compose
                            Mobile  → Gmail app compose */}
                        <button
                          className="gmail-btn"
                          title="Open Gmail Compose"
                          disabled={sendingId === email._id}
                          onClick={() => handleGmail(email)}
                        >
                          {sendingId === email._id ? (
                            <RefreshCw size={16} className="spin" />
                          ) : (
                            <>
                              <Mail size={17} />
                              Gmail
                              <ExternalLink size={13} />
                            </>
                          )}
                        </button>

                        {/* Apply button:
                            Desktop → job application URL
                            Mobile  → Gmail app compose (pre-filled) */}
                        <button
                          className="apply-btn"
                          title="Open Gmail Compose (mobile) or application link (desktop)"
                          disabled={sendingId === email._id}
                          onClick={() => handleApplyLink(email)}
                        >
                          <ExternalLink size={16} />
                          Apply
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <div className="pagination-info">
            Page {page} of {pagination.totalPages || 1}
          </div>

          <div className="pagination-buttons">
            <button
              className="page-arrow"
              disabled={page === 1 || loading}
              onClick={() => goToPage(page - 1)}
            >
              <ChevronLeft size={17} />
              Previous
            </button>

            {getPageNumbers().map((number) => (
              <button
                key={number}
                className={`page-number ${page === number ? "active" : ""}`}
                disabled={loading}
                onClick={() => goToPage(number)}
              >
                {number}
              </button>
            ))}

            <button
              className="page-arrow"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => goToPage(page + 1)}
            >
              Next
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}