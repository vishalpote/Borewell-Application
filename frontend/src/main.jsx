import React from "react";
import ReactDOM from "react-dom/client";
import { Router } from "wouter";
import App from "./app/App.jsx";
import { ThemeProvider } from "./shared/theme/ThemeContext.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider>
      <Router>
        <App />
      </Router>
    </ThemeProvider>
  </React.StrictMode>,
);
