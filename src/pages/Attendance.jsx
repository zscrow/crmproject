import { useRef, useState } from "react";
import { useCrm, useUi, useNow } from "../context.jsx";
import Crm from "../domain/crm.mjs";
import Service from "../domain/service.mjs";
import { Avatar, Icon, Empty, Ring, waitLabel } from "../components/UI.jsx";
function situation(c, now) {
  if (Crm.cardState(c, now) === "closed") return "closed";
  return Service.isWaiting(c) ? "waiting" : "answered";
}
export default function Attendance() {
  const now = useNow();
  const { state, actions, actor, visible } = useCrm(),
    ui = useUi();
  const [mineOnly, setMineOnly] = useState(false),
    [sector, setSector] = useState(""),
    [query, setQuery] = useState(""),
    [unanswered, setUnanswered] = useState(false),
    [unreadOnly, setUnreadOnly] = useState(false),
    [stateFilter, setStateFilter] = useState("");
  const shelf = useRef(),
    drag = useRef(null);
  const open = visible.filter((c) => c.sessionState === "open");
  const sectorOrder = [
    "Impressão",
    "Arte",
    "E-commerce",
    "Triagem",
    "Financeiro",
  ];
  const allowed = Crm.allowedSectors(actor, [
    ...sectorOrder.filter((s) => state.sectors.includes(s)),
    ...state.sectors.filter((s) => !sectorOrder.includes(s)),
  ]);
  const effectiveSector = allowed.includes(sector) ? sector : "";
  let list = open.filter(
    (c) =>
      (!mineOnly || c.assigneeId === actor.id) &&
      (!effectiveSector || c.sector === effectiveSector) &&
      (!unanswered || Service.isWaiting(c)) &&
      (!unreadOnly || c.unreadCount > 0) &&
      (!stateFilter || situation(c, now) === stateFilter) &&
      `${c.name} ${c.phone} ${c.company}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  list = list
    .slice()
    .sort((a, b) =>
      state.serviceSort === "name"
        ? a.name.localeCompare(b.name, "pt-BR")
        : state.serviceSort === "recent"
          ? Date.parse(b.lastInboundAt) - Date.parse(a.lastInboundAt)
          : Number(Service.isWaiting(b)) - Number(Service.isWaiting(a)) ||
            Service.waitMs(b) - Service.waitMs(a) ||
            Date.parse(b.lastInboundAt) - Date.parse(a.lastInboundAt),
    );
  const counts = { waiting: 0, answered: 0, closed: 0 };
  for (const c of open) counts[situation(c, now)]++;
  const onTime = open.length
    ? Math.round(((open.length - counts.waiting) / open.length) * 100)
    : 100;
  const pending = state.reminders.filter(
    (r) => !r.done && visible.some((c) => c.id === r.contactId),
  ).length;
  const bySector = allowed.map((name) => ({
    name,
    total: open.filter((c) => c.sector === name).length,
  }));
  const peak = Math.max(1, ...bySector.map((x) => x.total));
  const shortcuts = [
    ["waiting", "Aguardando resposta", "chat", "coral"],
    ["answered", "Respondidos", "shield", "teal"],
    ["closed", "Janela fechada", "clock", "slate"],
  ];
  return (
    <>
      <div className="service-heading">
        <div>
          <h1>Atendimentos</h1>
          <p>
            {open.length} conversas em aberto. Uma fila simples para o seu dia.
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
      <div className="shortcut-row" role="group" aria-label="Situação">
        {shortcuts.map(([id, label, icon, tone]) => (
          <button
            key={id}
            className={`shortcut-card tone-${tone} ${stateFilter === id ? "active" : ""}`}
            aria-pressed={stateFilter === id}
            onClick={() => setStateFilter(stateFilter === id ? "" : id)}
          >
            <span className="shortcut-icon">
              <Icon name={icon} />
            </span>
            <span>
              <b>{label}</b>
              <small>
                {counts[id]} {counts[id] === 1 ? "conversa" : "conversas"}
              </small>
            </span>
            <Icon name="arrow" />
          </button>
        ))}
      </div>
      <div
        className="sector-quickbar"
        aria-label="Setores de atendimento"
        ref={shelf}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse")
            drag.current = {
              x: e.clientX,
              left: shelf.current.scrollLeft,
              moved: false,
            };
        }}
        onPointerMove={(e) => {
          if (drag.current && Math.abs(e.clientX - drag.current.x) > 5) {
            drag.current.moved = true;
            shelf.current.scrollLeft =
              drag.current.left - (e.clientX - drag.current.x);
          }
        }}
        onPointerUp={() =>
          setTimeout(() => {
            drag.current = null;
          }, 0)
        }
        onPointerLeave={() => {
          drag.current = null;
        }}
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {["", ...allowed].map((s) => (
          <button
            key={s}
            className={effectiveSector === s ? "active" : ""}
            aria-pressed={effectiveSector === s}
            onClick={() => setSector(s)}
          >
            {s || "Automático"}
            <span>
              {s ? open.filter((c) => c.sector === s).length : open.length}
            </span>
            <i className="tile-bar">
              <b
                style={{
                  width: `${open.length ? ((s ? open.filter((c) => c.sector === s).length : open.length) / open.length) * 100 : 0}%`,
                }}
              />
            </i>
          </button>
        ))}
      </div>
      <div className="service-toolbar">
        <label className="service-search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Buscar atendimento"
            placeholder="Buscar cliente ou telefone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button
          className={`unanswered-filter mine-filter ${mineOnly ? "active" : ""}`}
          aria-pressed={mineOnly}
          onClick={() => setMineOnly(!mineOnly)}
        >
          Só meus atendimentos
        </button>
        <label className="queue-sort-control">
          <span className="sr-only">Organizar atendimentos</span>
          <select
            value={state.serviceSort}
            onChange={(e) => actions.setSort(e.target.value)}
          >
            <option value="unanswered">Não respondidos primeiro</option>
            <option value="recent">Mais recentes</option>
            <option value="name">Nome: A a Z</option>
          </select>
        </label>
        <button
          className={`unanswered-filter ${unanswered ? "active" : ""}`}
          aria-pressed={unanswered}
          onClick={() => setUnanswered(!unanswered)}
        >
          Somente sem resposta
        </button>
        <button
          className={`unanswered-filter ${unreadOnly ? "active" : ""}`}
          aria-pressed={unreadOnly}
          onClick={() => setUnreadOnly(!unreadOnly)}
        >
          Somente não lidas
        </button>
        {(query ||
          effectiveSector ||
          mineOnly ||
          unanswered ||
          unreadOnly ||
          stateFilter) && (
          <button
            className="clear-service"
            onClick={() => {
              setQuery("");
              setSector("");
              setMineOnly(false);
              setUnanswered(false);
              setUnreadOnly(false);
              setStateFilter("");
            }}
          >
            Limpar filtros
          </button>
        )}
      </div>
      <div className="queue-layout">
        <section className="queue-table" aria-label="Fila de atendimentos">
          <div className="queue-head" aria-hidden="true">
            <span>Cliente</span>
            <span>Última mensagem</span>
            <span>Situação</span>
          </div>
          <div className="service-grid compact-service-grid">
            {list.map((c) => (
              <ServiceCard key={c.id} contact={c} />
            ))}
            {!list.length && (
              <Empty description="Nenhum atendimento neste filtro.">
                <button
                  className="secondary"
                  onClick={() => ui.navigate("contacts")}
                >
                  Ver clientes
                </button>
              </Empty>
            )}
          </div>
        </section>
        <aside className="queue-insights" aria-label="Resumo do dia">
          <section className="insight-card">
            <h2>Em dia</h2>
            <div className="insight-ring">
              <Ring
                value={onTime}
                color="var(--teal)"
                label={`${onTime}% das conversas respondidas`}
              />
              <div>
                <strong>{onTime}%</strong>
                <small>
                  {counts.waiting} aguardando · {counts.answered} respondidas
                </small>
              </div>
            </div>
          </section>
          <section className="insight-card">
            <h2>Por setor</h2>
            <div className="column-chart" role="list">
              {bySector.map((x) => (
                <div role="listitem" key={x.name} title={x.name}>
                  <b>{x.total}</b>
                  <i style={{ height: `${(x.total / peak) * 100}%` }} />
                  <span>{x.name.slice(0, 3)}</span>
                </div>
              ))}
            </div>
          </section>
          <button
            className="insight-card insight-link"
            onClick={() => ui.navigate("reminders")}
          >
            <span>
              <b>{pending}</b>
              <small>
                {pending === 1 ? "lembrete pendente" : "lembretes pendentes"}
              </small>
            </span>
            <Icon name="arrow" />
          </button>
        </aside>
      </div>
    </>
  );
}
export function ServiceCard({ contact: c }) {
  const ui = useUi(),
    status = Crm.cardState(c),
    closed = c.sessionState === "closed";
  return (
    <article
      aria-label={
        status === "closed"
          ? "Janela fechada ou atendimento finalizado"
          : status === "waiting"
            ? "Mensagem nova"
            : "Em dia"
      }
      className={`service-tile state-${status}`}
    >
      <button
        className="service-tile-main"
        aria-label={`${closed ? "Ver histórico de" : "Abrir atendimento de"} ${c.name}`}
        onClick={() => ui.openConversation(c.id)}
      >
        <div>
          <Avatar contact={c} />
          <span>
            <b>{c.name}</b>
            <small>{c.phone}</small>
          </span>
        </div>
        <p>{c.preview || "Inicie o atendimento."}</p>
      </button>
      <footer className="service-tile-footer">
        <span className="sector-chip">{c.sector}</span>
        <em
          className={`state-pill ${status === "closed" ? "is-closed" : Service.isWaiting(c) ? "is-waiting" : "is-ok"}`}
        >
          {status === "closed"
            ? "Janela fechada"
            : Service.isWaiting(c)
              ? `Aguarda há ${waitLabel(Service.waitMs(c))}`
              : "Respondido"}
        </em>
        <button
          aria-label={`Detalhes de ${c.name}`}
          onClick={() => ui.setDialog({ type: "details", contactId: c.id })}
        >
          Detalhes <Icon name="arrow" />
        </button>
      </footer>
    </article>
  );
}
