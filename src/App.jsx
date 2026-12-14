import React from "react";
import { Routes, Route, NavLink, Navigate } from "react-router-dom";
import NotAppliedPage from "./pages/NotAppliedPage.jsx";
import AppliedPage from "./pages/AppliedPage.jsx";
import "./App.css";

export default function App() {
  return (
    <div className="dashboard">
      <header className="header">
        <div>
          <h1>Job Hunting Dashboard</h1>
          <p>Manage your job application emails</p>
        </div>

        <nav className="top-nav">
          <NavLink
            to="/not-applied"
            className={({ isActive }) =>
              `nav-link ${isActive ? "active" : ""}`
            }
          >
            Not Applied
          </NavLink>
          <NavLink
            to="/applied"
            className={({ isActive }) =>
              `nav-link ${isActive ? "active" : ""}`
            }
          >
            Applied
          </NavLink>
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<Navigate to="/not-applied" replace />} />
        <Route path="/not-applied" element={<NotAppliedPage />} />
        <Route path="/applied" element={<AppliedPage />} />
        <Route path="*" element={<Navigate to="/not-applied" replace />} />
      </Routes>

      <footer>Job Hunting Email Management System</footer>
    </div>
  );
}