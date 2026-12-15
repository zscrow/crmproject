import React from "react";
import { createRoot } from "react-dom/client";
import "./styles/klivo.css";
import Auth from "./Auth.jsx";
document.documentElement.dataset.theme ||= "dark";
const root = createRoot(document.getElementById("root"));
if (import.meta.env.DEV && window.location.pathname === "/demo") {
  import("./Demo.jsx").then(({ default: Demo }) => root.render(<Demo />));
} else {
  root.render(<Auth />);
}
