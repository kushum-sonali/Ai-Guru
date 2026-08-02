import styles from "./page.module.css";

export default function Home() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>

        <div style={{ textAlign: "center", marginBottom: "48px" }}>
          <span style={{
            display: "inline-block",
            fontSize: "12px",
            fontWeight: 500,
            background: "#EEEDFE",
            color: "#3C3489",
            padding: "4px 14px",
            borderRadius: "20px",
            marginBottom: "16px"
          }}>
            AI-Guru docs
          </span>

          <h1 style={{ fontSize: "36px", fontWeight: 500, margin: "0 0 12px" }}>
            Learn by building, not reading
          </h1>

          <p style={{ fontSize: "16px", color: "#666", margin: "0 0 28px" }}>
            Visual, interactive, step-by-step lessons for MERN · AI Engineering · LLMs
          </p>

          <a href="/learn" style={{
            display: "inline-block",
            padding: "10px 24px",
            border: "1px solid #ddd",
            borderRadius: "8px",
            fontWeight: 500,
            fontSize: "14px",
            textDecoration: "none",
            color: "inherit"
          }}>
            Start learning →
          </a>
        </div>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "12px"
        }}>
          {tracks.map((track) => (
            <a key={track.title} href={track.href} style={{
              display: "block",
              padding: "20px",
              border: "1px solid #eee",
              borderRadius: "12px",
              textDecoration: "none",
              color: "inherit"
            }}>
              <p style={{ fontSize: "11px", color: "#999", margin: "0 0 6px" }}>{track.label}</p>
              <p style={{ fontSize: "15px", fontWeight: 500, margin: "0 0 4px" }}>{track.title}</p>
              <p style={{ fontSize: "13px", color: "#666", margin: 0 }}>{track.desc}</p>
            </a>
          ))}
        </div>

      </main>
    </div>
  );
}

const tracks = [
  { label: "Track 1", title: "MERN Stack", desc: "React, Node, MongoDB, Express", href: "/learn/mern" },
  { label: "Track 2", title: "AI Engineering", desc: "LLMs, RAG, Agents, MCP", href: "/learn/ai" },
  { label: "Track 3", title: "System Design", desc: "SaaS architecture, scale", href: "/learn/system-design" },
];