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

/**
 * status: "Not Applied" | "Applied"
 */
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
          status, // fixed per page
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

  // Reset page when switching pages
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

  const handleGmail = async (email) => {
    const toAddress = (email.email || email.emailAddress || "").trim();

    if (!toAddress) {
      alert("This record has no email address.");
      return;
    }

    const params = new URLSearchParams({
      view: "cm",
      fs: "1",
      to: toAddress,
      su: email.subject || "",
      body: email.content || "",
    });

    const gmailUrl = `https://mail.google.com/mail/u/0/?${params.toString()}`;

    const gmailTab = window.open(gmailUrl, "_blank");
    if (!gmailTab) {
      alert("Please allow pop-ups for this website.");
      return;
    }

    if (email.status !== "Applied") {
      setSendingId(email._id);
      try {
        const response = await axios.patch(
          `${API}/emails/${email._id}/status`,
          { status: "Applied" }
        );

        // If we're on the Not Applied page, remove it from the list.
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
    }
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
      {/* STATISTICS */}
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

      {/* EMAIL TABLE */}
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