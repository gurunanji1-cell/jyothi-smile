import axios from "axios";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const http = axios.create({ baseURL: API });

export const imageUrl = (id) => `${API}/images/${id}`;

export const waLink = (number, text = "") => {
  const digits = (number || "").replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};

export const telLink = (number) => `tel:${(number || "").replace(/[^\d+]/g, "")}`;

export const mapEmbed = (q) => `https://www.google.com/maps?q=${encodeURIComponent(q || "")}&output=embed`;
export const mapLink = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q || "")}`;

export const isValidMobile = (m) => /^(\+?91)?[6-9]\d{9}$/.test((m || "").replace(/[\s-]/g, ""));

export const todayStr = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
