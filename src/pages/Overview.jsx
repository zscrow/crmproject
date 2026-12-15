import { useState } from "react";
import { useCrm, useUi, useNow } from "../context.jsx";
import Crm from "../domain/crm.mjs";
import Service from "../domain/service.mjs";
import { Avatar, Icon, Ring, waitLabel } from "../components/UI.jsx";

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];
function Calendar({ reminders, now }) {
  const [offset, setOffset] = useState(0);
  const base = new Date(now);
  const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const marks = new Set(
    reminders
      .map((r) => new Date(r.at))
      .filter(
        (d) =>
          d.getFullYear() === first.getFullYear() &&
          d.getMonth() === first.getMonth(),
      )
      .map((d) => d.getDate()),
  );
  const today = new Date(now);
  const isToday = (d) =>
    today.getFullYear() === first.getFullYear() &&
    today.getMonth() === first.getMonth() &&
    today.getDate() === d;
  const cells = [
    ...Array(first.getDay()).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  return (
    <section className="insight-card calendar" aria-label="Calendário">
      <header>
        <button
          className="cal-nav"
          aria-label="Mês anterior"
          onClick={() => setOffset(offset - 1)}
        >
          ‹
        </button>
        <h2>
          {first.toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric",
          })}
        </h2>
        <button
          className="cal-nav"
          aria-label="Próximo mês"
          onClick={() => setOffset(offset + 1)}
        >
          ›
        </button>
      </header>
      <div className="cal-grid">
        {WEEK.map((d, i) => (
          <span className="cal-week" key={i}>
            {d}
          </span>
        ))}
        {cells.map((d, i) => (
          <span
            key={i}
            className={`cal-day ${d && isToday(d) ? "today" : ""} ${d && marks.has(d) ? "marked" : ""}`}
          >
            {d}
          </span>
        ))}
      </div>
    </section>
  );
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
  const mineShare = open.length
    ? Math.round((mine.length / open.length) * 100)
    : 0;
  const sectors = Crm.allowedSectors(actor, state.sectors).map((name) => ({
    name,
    total: open.filter((c) => c.sector === name).length,
    waiting: waiting.filter((c) => c.sector === name).length,
  }));
  const peak = Math.max(1, ...sectors.map((s) => s.total));
  const firstName = (actor.name || "").split(" ")[0];
  const stats = [
    ["Em aberto", open.length, "chat", "accent", "attendance"],
    ["Aguardando resposta", waiting.length, "clock", "warn", "attendance"],
    ["Janela fechada", closedWindow.length, "shield", "danger", "contacts"],
    ["Lembretes", reminders.length, "list", "ok", "reminders"],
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
      </div>
      <section className="hero-card" aria-label="Atendimento em dia">
        <small>Atendimento em dia</small>
        <strong>{onTime}%</strong>
        <div
          className="meter"
          role="img"
          aria-label={`${onTime}% das conversas em aberto estão respondidas`}
        >
          <span style={{ width: `${onTime}%` }}>{onTime}%</span>
          <i />
        </div>
        <div className="hero-stats">
          {stats.map(([label, value, icon, tone, page]) => (
            <button
              key={label}
              className={`mini-stat tone-${tone}`}
              onClick={() => ui.navigate(page)}
            >
              <Icon name={icon} />
              <b>{value}</b>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>
      <div className="overview-grid">
        <section className="insight-card table-card">
          <header>
            <h2>Fila de espera</h2>
            <button className="link" onClick={() => ui.navigate("attendance")}>
              Ver todos
            </button>
          </header>
          <table className="mini-table">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Setor</th>
                <th>Espera</th>
              </tr>
            </thead>
            <tbody>
              {waiting.slice(0, 5).map((c) => (
                <tr key={c.id}>
                  <td>
                    <button
                      className="row-link"
                      aria-label={`Abrir atendimento de ${c.name}`}
                      onClick={() => ui.openConversation(c.id)}
                    >
                      <Avatar contact={c} small />
                      <b>{c.name}</b>
                    </button>
                  </td>
                  <td>{c.sector}</td>
                  <td>
                    <em className="wait-chip">
                      {waitLabel(Service.waitMs(c, now))}
                    </em>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!waiting.length && (
            <p className="panel-empty">Tudo respondido. Bom trabalho!</p>
          )}
        </section>
        <Calendar reminders={reminders} now={now} />
        <section className="insight-card">
          <header>
            <h2>Conversas por setor</h2>
          </header>
          <div className="column-chart tall" role="list">
            {sectors.map((x) => (
              <div role="listitem" key={x.name} title={x.name}>
                <b>{x.total}</b>
                <i style={{ height: `${(x.total / peak) * 100}%` }} />
                <span>{x.name.slice(0, 4)}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="insight-card rings-card">
          <header>
            <h2>Ritmo da equipe</h2>
          </header>
          <div className="ring-line">
            <Ring
              value={onTime}
              color="var(--teal)"
              label={`${onTime}% em dia`}
            />
            <div>
              <small>Em dia</small>
              <strong>{onTime}%</strong>
            </div>
          </div>
          <div className="ring-line">
            <Ring
              value={mineShare}
              color="var(--danger)"
              label={`${mineShare}% com você`}
            />
            <div>
              <small>Com você</small>
              <strong>{mineShare}%</strong>
            </div>
          </div>
        </section>
      </div>
      <section className="promo-banner">
        <p>
          {overdue.length
            ? `${overdue.length} ${overdue.length === 1 ? "lembrete venceu" : "lembretes venceram"}. Retome o contato com seus clientes.`
            : "Fora da janela de 24 horas, só modelos aprovados podem ser enviados."}
        </p>
        <button
          className="primary"
          onClick={() =>
            ui.navigate(overdue.length ? "reminders" : "templates")
          }
        >
          {overdue.length ? "Ver lembretes" : "Ver modelos"}
        </button>
      </section>
    </div>
  );
}
