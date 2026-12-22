import { arrangeDashboardAction } from "@/app/dashboard/actions";
import { AnalyticsChart } from "@/components/AnalyticsView";
import { DashboardSwitcher, type SwitcherState } from "@/components/DashboardSwitcher";
import { PanelRange } from "@/components/PanelRange";
import { FitPages } from "@/components/FitPages";
import { NoticeRows } from "@/components/NoticeRows";
import { LETTER_ICON } from "@/lib/dashboard-layout";
import { cleanHtml } from "@/lib/html";
import type { BoardPanel } from "@/lib/dashboard-view";

export function DashboardBoard({
  panels,
  arrange,
  switcher,
}: {
  panels: BoardPanel[];
  arrange?: { dashboardId: string };
  switcher?: SwitcherState;
}) {
  if (!panels.length) return <p className="dashboard-empty">Nothing is on this dashboard yet.</p>;
  return (
    <div className="dashboard-board">
    <div className="dashboard-grid">
      {panels.map((panel, index) => (
        <section key={panel.id} className="dashboard-panel" data-span={panel.span} data-height={panel.height}>
          {panel.show === "html" || (!panel.heading && !panel.period) ? null : (
            <div className="dashboard-panel-head">
              {panel.heading ? <p className="dashboard-panel-title">{panel.heading}</p> : <span />}
              {panel.period === 7 || panel.period === 28 || panel.period === 90 ? <PanelRange panelId={panel.id} period={panel.period} /> : null}
            </div>
          )}
          <div className="dashboard-panel-body">
            {panel.show === "html" ? <div dangerouslySetInnerHTML={{ __html: panel.html }} /> : null}
            {panel.show === "text" ? <TextBody body={panel.body} /> : null}
            {panel.show === "links" ? <LinkList links={panel.links} empty={panel.empty} /> : null}
            {panel.show === "cards" ? <LinkCards links={panel.links} empty={panel.empty} /> : null}
            {panel.show === "icons" ? <IconRow links={panel.links} items={panel.items} empty={panel.empty} /> : null}
            {panel.show === "notices" ? <NoticeBlock panel={panel} /> : null}
            {panel.show === "items" ? <ItemList items={panel.items} empty={panel.empty} /> : null}
            {panel.show === "table" ? <RecordTable panel={panel} /> : null}
            {panel.show === "chart" && panel.chart ? <AnalyticsChart chart={panel.chart} empty={panel.empty} /> : null}
            {panel.show === "switcher" && switcher ? <DashboardSwitcher switcher={switcher} /> : null}
          </div>
          {arrange ? (
            <form action={arrangeDashboardAction} className="dashboard-arrange">
              <input type="hidden" name="dashboardId" value={arrange.dashboardId} />
              <input type="hidden" name="panelId" value={panel.id} />
              <button className="secondary" type="submit" name="intent" value="up" disabled={index === 0}>Move up</button>
              <button className="secondary" type="submit" name="intent" value="down" disabled={index === panels.length - 1}>Move down</button>
              {panel.essential ? null : <button className="secondary" type="submit" name="intent" value="hide">Hide</button>}
            </form>
          ) : null}
        </section>
      ))}
    </div>
    </div>
  );
}

function TextBody({ body }: { body: string }) {
  if (!body.trim()) return null;
  if (body.includes("<")) return <div className="dashboard-text" dangerouslySetInnerHTML={{ __html: cleanHtml(body) }} />;
  return body.split(/\n{2,}/).map((part, index) => <p key={index}>{part}</p>);
}

function iconBox(width: number, height: number) {
  if (!width && !height) return undefined;
  return { width: width || height, height: height || width };
}

function LinkIcon({ html, width, height }: { html: string; width: number; height: number }) {
  if (!html) return null;
  const box = iconBox(width, height);
  return <span className={box ? "dashboard-icon-sized" : undefined} style={box} dangerouslySetInnerHTML={{ __html: html }} />;
}

function LetterMark({ letter, width, height }: { letter: string; width: number; height: number }) {
  const box = iconBox(width, height);
  const style = box ? { ...box, fontSize: box.height } : undefined;
  return (
    <span className={box ? "dashboard-icon-sized" : undefined} style={style}>
      <span className="dashboard-icon-mark" aria-hidden="true">{letter.slice(0, 1)}</span>
    </span>
  );
}

function LinkList({ links, empty }: { links: BoardPanel["links"]; empty: string }) {
  if (!links.length) return <p>{empty}</p>;
  return (
    <FitPages label="Links" listClass="dashboard-links" items={links.map((link) => {
      const icon = link.iconId === LETTER_ICON
        ? <LetterMark letter={link.label} width={link.iconWidth} height={link.iconHeight} />
        : <LinkIcon html={link.iconHtml} width={link.iconWidth} height={link.iconHeight} />;
      const words = link.iconOnly && (link.iconHtml || link.iconId === LETTER_ICON) ? <span className="visually-hidden">{link.label}</span> : link.label;
      return (
        <li key={`${link.href}-${link.label}`}>
          <a href={link.href}>
            {link.iconSide !== "right" ? icon : null}
            {words}
            {link.iconSide === "right" ? icon : null}
          </a>
        </li>
      );
    })} />
  );
}

function LinkCards({ links, empty }: { links: BoardPanel["links"]; empty: string }) {
  if (!links.length) return <p>{empty}</p>;
  return (
    <div className="dashboard-link-cards">
      {links.map((link) => {
        const hasIcon = Boolean(link.iconHtml) || link.iconId === LETTER_ICON;
        const mark = link.iconId === LETTER_ICON
          ? <LetterMark letter={link.label} width={link.iconWidth} height={link.iconHeight} />
          : <LinkIcon html={link.iconHtml} width={link.iconWidth} height={link.iconHeight} />;
        return (
          <a key={`${link.href}-${link.label}`} className={link.iconOnly && hasIcon ? "dashboard-link-card is-icon" : "dashboard-link-card"} href={link.href}>
            {mark}
            {link.iconOnly && hasIcon ? <span className="visually-hidden">{link.label}</span> : <span>{link.label}</span>}
          </a>
        );
      })}
    </div>
  );
}

function IconRow({ links, items, empty }: { links: BoardPanel["links"]; items: BoardPanel["items"]; empty: string }) {
  const tiles = links.length
    ? links.map((link) => ({ key: `${link.href}-${link.label}`, href: link.href, title: link.label, fileId: link.fileId, iconHtml: link.iconHtml, iconWidth: link.iconWidth, iconHeight: link.iconHeight }))
    : items.map((item) => ({ key: item.href || item.title, href: item.href, title: item.title, fileId: "", iconHtml: "", iconWidth: 0, iconHeight: 0 }));
  if (!tiles.length) return <p>{empty}</p>;
  return (
    <div className="dashboard-icons">
      {tiles.map((tile) => {
        const mark = tile.iconHtml
          ? <LinkIcon html={tile.iconHtml} width={tile.iconWidth} height={tile.iconHeight} />
          : tile.fileId
            ? <img src={`/files/${tile.fileId}?inline=1`} alt="" />
            : <span className="dashboard-icon-mark" aria-hidden="true">{tile.title.slice(0, 1)}</span>;
        return tile.href ? (
          <a key={tile.key} className="dashboard-icon" href={tile.href}>{mark}<span>{tile.title}</span></a>
        ) : (
          <span key={tile.key} className="dashboard-icon">{mark}<span>{tile.title}</span></span>
        );
      })}
    </div>
  );
}

function NoticeBlock({ panel }: { panel: BoardPanel }) {
  if (!panel.items.length) return <p>{panel.empty}</p>;
  return (
    <NoticeRows notices={panel.items.map((item) => ({
      id: item.mark || "",
      title: item.title,
      summary: item.meta,
      date: item.date || "",
      unread: Boolean(item.unread),
      detail: item.detail || "",
      buttons: item.buttons || [],
    }))} />
  );
}

function ItemList({ items, empty }: { items: BoardPanel["items"]; empty: string }) {
  if (!items.length) return <p>{empty}</p>;
  return (
    <FitPages label="Items" listClass="dashboard-links" items={items.map((item) => {
      const href = item.mark && item.href ? `/announce/open?id=${encodeURIComponent(item.mark)}&next=${encodeURIComponent(item.href)}` : item.href;
      return (
        <li key={`${item.mark || ""}-${item.href}-${item.title}`}>
          {item.badge ? <span className="dashboard-unread">{item.badge}</span> : null}
          {href ? <a href={href}>{item.title}</a> : item.title}
          {!href && item.mark ? (
            <form method="post" action="/announce/open">
              <input type="hidden" name="id" value={item.mark} />
              <button className="secondary" type="submit">Mark read</button>
            </form>
          ) : null}
          {item.meta ? <span className="dashboard-meta">{item.meta}</span> : null}
        </li>
      );
    })} />
  );
}

function RecordTable({ panel }: { panel: BoardPanel }) {
  if (!panel.records.length) return <p>{panel.empty}</p>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>{panel.columns.map((column) => <th key={column}>{column}</th>)}</tr>
        </thead>
        <tbody>
          {panel.records.map((record, index) => (
            <tr key={index}>{record.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
