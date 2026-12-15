import { useCrm, useUi, useNow } from "../context.jsx";
import Crm from "../domain/crm.mjs";
import Service from "../domain/service.mjs";
import { Avatar, Icon } from "../components/UI.jsx";

function waitLabel(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${String(minutes % 60).padStart(2, "0")}min`;
}

export default function Overview() {
  const now = useNow();
  const { state, actor, visible } = useCrm(),
    ui = useUi();
  const open = visible.filter((c) => c.sessionState === "open"),
    waiting = open
      .filter((c) => Service.isWaiting(c))
      .sort((a, b) => Service.waitMs(b, now) - Service.waitMs(a, now)),
    mine = open.filter((c) => c.assigneeId === actor.id),
    closedWindow = visible.filter((c) => Crm.cardState(c, now) === "closed"),
    reminders = state.reminders
      .filter((r) => !r.done && visible.some((c) => c.id === r.contactId))
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
    overdue = reminders.filter((r) => Date.parse(r.at) < now);
  const onTime = open.length
    ? Math.round(((open.length - waiting.length) / open.length) * 100)
    : 100;
  const sectors = Crm.allowedSectors(actor, state.sectors).map((name) => ({
    name,
    total: open.filter((c) => c.sector === name).length,
    waiting: waiting.filter((c) => c.sector === name).length,
  }));
  const peak = Math.max(1, ...sectors.map((s) => s.total));
  const firstName = (actor.name || "").split(" ")[0];
  const stats = [
    {
      label: "Em aberto",
      value: open.length,
      icon: "chat",
      tone: "accent",
      page: "attendance",
      hint: `${mine.length} com você`,
    },
    {
      label: "Aguardando resposta",
      value: waiting.length,
      icon: "clock",
      tone: "warn",
      page: "attendance",
      hint: waiting.length ? "Responda primeiro" : "Nada pendente",
    },
    {
      label: "Janela fechada",
      value: closedWindow.length,
      icon: "shield",
      tone: "danger",
      page: "contacts",
      hint: "Só modelos aprovados",
    },
    {
      label: "Lembretes",
      value: reminders.length,
      icon: "list",
      tone: "ok",
      page: "reminders",
      hint: overdue.length ? `${overdue.length} vencidos` : "Em dia",
    },
  ];
  return (
    <div className="overview">
      <div className="page-heading">
        <div>
          <div className="eyebrow">VISÃO GERAL</div>
          <h1>Olá{firstName ? `, ${firstName}` : ""}</h1>
          <p>
            {waiting.length
              ? `${waiting.length} ${waiting.length === 1 ? "cliente espera" : "clientes esperam"} uma resposta agora.`
              : "Nenhum cliente esperando resposta agora."}
          </p>
        </div>
        <button
          className="primary"
          onClick={() => ui.setDialog({ type: "contact" })}
        >
          <Icon name="plus" />
          Novo cliente
        </button>
      </div>
      <section className="stat-grid" aria-label="Indicadores">
        {stats.map((s) => (
          <button
            key={s.label}
            className={`stat-card tone-${s.tone}`}
            onClick={() => ui.navigate(s.page)}
          >
            <span className="stat-icon">
              <Icon name={s.icon} />
            </span>
            <strong>{s.value}</strong>
            <span className="stat-label">{s.label}</span>
            <small>{s.hint}</small>
          </button>
        ))}
      </section>
      <section className="surface overview-health">
        <div>
          <span className="eyebrow">ATENDIMENTO EM DIA</span>
          <strong>{onTime}%</strong>
        </div>
        <div
          className="meter"
          role="img"
          aria-label={`${onTime}% das conversas em aberto estão respondidas`}
        >
          <span style={{ width: `${onTime}%` }}>{onTime}%</span>
        </div>
      </section>
      <div className="overview-columns">
        <section className="surface overview-panel">
          <header>
            <h2>Fila de espera</h2>
            <button className="link" onClick={() => ui.navigate("attendance")}>
              Ver todos
            </button>
          </header>
          {waiting.slice(0, 5).map((c) => (
            <button
              key={c.id}
              className="queue-row"
              aria-label={`Abrir atendimento de ${c.name}`}
              onClick={() => ui.openConversation(c.id)}
            >
              <Avatar contact={c} />
              <span>
                <b>{c.name}</b>
                <small>{c.preview || c.sector}</small>
              </span>
              <em>{waitLabel(Service.waitMs(c, now))}</em>
            </button>
          ))}
          {!waiting.length && (
            <p className="panel-empty">Tudo respondido. Bom trabalho!</p>
          )}
        </section>
        <section className="surface overview-panel">
          <header>
            <h2>Conversas por setor</h2>
          </header>
          <div className="bar-chart" role="list">
            {sectors.map((s) => (
              <div className="bar-row" role="listitem" key={s.name}>
                <span>{s.name}</span>
                <div className="bar-track">
                  <i style={{ width: `${(s.total / peak) * 100}%` }} />
                </div>
                <b>{s.total}</b>
              </div>
            ))}
            {!sectors.length && (
              <p className="panel-empty">Nenhum setor disponível.</p>
            )}
          </div>
        </section>
        <section className="surface overview-panel">
          <header>
            <h2>Próximos lembretes</h2>
            <button className="link" onClick={() => ui.navigate("reminders")}>
              Abrir
            </button>
          </header>
          {reminders.slice(0, 4).map((r) => (
            <div className="reminder-mini" key={r.id}>
              <span className={Date.parse(r.at) < now ? "dot late" : "dot"} />
              <span>
                <b>{r.text}</b>
                <small>
                  {visible.find((c) => c.id === r.contactId)?.name} ·{" "}
                  {new Date(r.at).toLocaleString("pt-BR", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </small>
              </span>
            </div>
          ))}
          {!reminders.length && (
            <p className="panel-empty">Nenhum lembrete pendente.</p>
          )}
        </section>
      </div>
    </div>
  );
}
