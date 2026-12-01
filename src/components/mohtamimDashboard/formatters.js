export const formatBnNumber = (num) => {
  const n = Number(num || 0);
  if (Number.isNaN(n)) return "০";
  return n.toLocaleString("bn-BD");
};

export const formatBDT = (amount) => `৳${formatBnNumber(Math.round(Number(amount || 0)))}`;

export const formatBnDate = (raw) => {
  if (!raw) return "—";
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return String(raw);
  return dt.toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const formatRelativeBn = (timestamp) => {
  if (!timestamp) return "";
  const diffMs = Date.now() - Number(timestamp);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "এইমাত্র";
  if (mins < 60) return `${formatBnNumber(mins)} মিনিট আগে`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${formatBnNumber(hours)} ঘণ্টা আগে`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${formatBnNumber(days)} দিন আগে`;
  return formatBnDate(timestamp);
};
