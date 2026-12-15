import { useCrm, useUi, useNow } from "../context.jsx";
import { Icon } from "../components/UI.jsx";

const PALETTE = ["#8b7cff", "#3ddc97", "#ff8a4c", "#ff4d8d", "#f5c451"];
const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

function Kpi({ label, value, hint, tone }) {
  return (
    <div className={`dash-kpi ${tone || ""}`}>
      <span className="dash-kpi-label">{label}</span>
      <strong className="dash-kpi-value">{value}</strong>
      {hint && <span className="dash-kpi-hint">{hint}</span>}
    </div>
  );
}

// Ring chart drawn with SVG; each part is a segment of the circle.
function Donut({ parts }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const radius = 54,
    length = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <svg
      viewBox="0 0 140 140"
      className="dash-donut-svg"
      role="img"
      aria-label="Distribuição da fila"
    >
      <circle cx="70" cy="70" r={radius} className="dash-donut-track" />
      {total > 0 &&
        parts.map((p) => {
          const share = (p.value / total) * length;
          const segment = (
            <circle
              key={p.label}
              cx="70"
              cy="70"
              r={radius}
              className="dash-donut-segment"
              stroke={p.color}
              strokeDasharray={`${share} ${length - share}`}
              strokeDashoffset={-offset}
            />
          );
          offset += share;
          return segment;
        })}
      <text x="70" y="68" textAnchor="middle" className="dash-donut-total">
        {total}
      </text>
      <text x="70" y="86" textAnchor="middle" className="dash-donut-caption">
        abertas
      </text>
    </svg>
  );
}

function MiniCalendar({ today }) {
  const year = today.getFullYear(),
    month = today.getMonth();
  const first = new Date(year, month, 1).getDay(),
    days = new Date(year, month + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: first }, () => null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  const monthName = today.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  return (
    <div className="dash-calendar">
      <div className="dash-calendar-head">
        <span>{monthName}</span>
      </div>
      <div className="dash-calendar-grid">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="dash-weekday">
            {d}
          </span>
        ))}
        {cells.map((day, i) => (
          <span
            key={i}
            className={`dash-day ${day === today.getDate() ? "today" : ""} ${day ? "" : "empty"}`}
          >
            {day || ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  useNow();
  const { state, visible } = useCrm();
  const ui = useUi();
  const today = new Date();

  const open = visible.filter((c) => c.sessionState === "open");
  const closed = visible.filter((c) => c.sessionState === "closed");
  const waiting = open.filter((c) => c.queueState === "Sem resposta");
  const reminders = (state.reminders || []).filter((r) => !r.done);

  const sectors = state.sectors.map((name) => ({
    name,
    count: open.filter((c) => c.sector === name).length,
  }));
  const maxSector = Math.max(1, ...sectors.map((s) => s.count));

  const queueLabels = {};
  for (const c of open) {
    const label = c.queueState || "Em atendimento";
    queueLabels[label] = (queueLabels[label] || 0) + 1;
  }
  const queueParts = Object.entries(queueLabels).map(([label, value], i) => ({
    label,
    value,
    color: PALETTE[i % PALETTE.length],
  }));

  return (
    <section className="dash" aria-labelledby="dash-title">
      <header className="dash-head">
        <div>
          <span className="eyebrow">Visão geral</span>
          <h1 id="dash-title">Painel</h1>
          <p>Resumo das conversas, da fila e dos lembretes da sua equipe.</p>
        </div>
        <button className="primary" onClick={() => ui.navigate("attendance")}>
          <Icon name="chat" /> Ver atendimentos
        </button>
      </header>

      <div className="dash-kpis">
        <Kpi
          label="Conversas abertas"
          value={open.length}
          hint={`${waiting.length} aguardando resposta`}
        />
        <Kpi
          label="Aguardando resposta"
          value={waiting.length}
          tone={waiting.length ? "warn" : ""}
          hint="Precisam de retorno"
        />
        <Kpi
          label="Atendimentos concluídos"
          value={closed.length}
          hint="Histórico da empresa"
        />
        <Kpi label="Clientes" value={visible.length} hint="Na sua base" />
      </div>

      <div className="dash-grid">
        <article className="dash-card dash-sectors">
          <h2>Conversas por setor</h2>
          {sectors.length === 0 && (
            <p className="dash-empty">Nenhum setor cadastrado.</p>
          )}
          <ul className="dash-bars-list">
            {sectors.map((s, i) => (
              <li key={s.name}>
                <span className="dash-bar-name">{s.name}</span>
                <span className="dash-bar-track">
                  <span
                    className="dash-bar-fill"
                    style={{
                      width: `${(s.count / maxSector) * 100}%`,
                      background: PALETTE[i % PALETTE.length],
                    }}
                  />
                </span>
                <span className="dash-bar-count">{s.count}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="dash-card dash-queue">
          <h2>Situação da fila</h2>
          {open.length === 0 ? (
            <p className="dash-empty">Nenhuma conversa aberta no momento.</p>
          ) : (
            <div className="dash-queue-body">
              <Donut parts={queueParts} />
              <ul className="dash-legend">
                {queueParts.map((p) => (
                  <li key={p.label}>
                    <i style={{ background: p.color }} />
                    <span>{p.label}</span>
                    <b>{p.value}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>

        <article className="dash-card dash-calendar-card">
          <h2>Calendário</h2>
          <MiniCalendar today={today} />
        </article>

        <article className="dash-card dash-tasks">
          <div className="dash-card-head">
            <h2>Lembretes pendentes</h2>
            <button
              className="secondary"
              onClick={() => ui.navigate("reminders")}
            >
              Ver todos
            </button>
          </div>
          {reminders.length === 0 ? (
            <p className="dash-empty">Tudo em dia. Nenhum lembrete pendente.</p>
          ) : (
            <ul className="dash-task-list">
              {reminders.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <span className="dash-task-dot" />
                  <span>{r.text}</span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </section>
  );
}
