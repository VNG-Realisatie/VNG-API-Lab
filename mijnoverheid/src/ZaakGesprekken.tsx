// "Mijn Gesprekken" op de zaakpagina, naar het Figma-ontwerp van MijnServices.
//
// Bron: de Gesprekken API (`apis/rest/gesprekken/next.yaml`), volgens het
// patroon "snapshot + events":
//   1. GET /gesprekken?aanleidingZaak=…  (snapshot, met Feed-Cursor-header)
//   2. GET /gesprekken/{uuid}             (bijdragen en deelnames, bij openklappen)
//   3. GET /events?aanleidingZaak=…       (SSE vanaf de cursor; elk event is een
//                                          CloudEvent met een JSONCommit als data)
//   4. POST /gespreksbijdragen            (nieuw bericht; komt via de stroom terug)
//
// EventSource kan geen Authorization-header meesturen, dus de stroom wordt met
// fetch gelezen en hier zelf geparsed.
import { Tabs } from "@ark-ui/react/tabs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type ApiCall = (path: string, init?: RequestInit) => Promise<Response>;

const API = "/apis/rest/gesprekken/next";

type Bijdrage = {
  url: string;
  verzender: string;
  tekstGespreksBijdrage?: string;
  tekstFragment?: string;
  leveringsmoment: string;
  automatisch?: boolean;
};

type Deelname = {
  url: string;
  type: "partij" | "actor";
  partij?: string | null;
  naam: string;
};

type Gesprek = {
  uuid: string;
  url: string;
  gespreksonderwerp: string;
  aanvangsmomentGesprek: string;
  momentEindeGesprek?: string | null;
  aanleidingZaak?: string | null;
  laatsteBijdrage?: Bijdrage | null;
};

type Detail = { deelnames: Deelname[]; bijdragen: Bijdrage[] };

function Icon({ id, className = "icon" }: { id: string; className?: string }) {
  return (
    <svg className={className} aria-hidden="true">
      <use href={`#${id}`} />
    </svg>
  );
}

const datum = (iso: string) =>
  new Date(iso).toLocaleDateString("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric" });

const moment = (iso: string) =>
  `${datum(iso)} - ${new Date(iso).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}`;

const auth = { Authorization: "Bearer dummy-token" };

// Leest een text/event-stream en roept onEvent aan per volledig bericht.
async function leesStroom(
  res: Response,
  onEvent: (e: { id?: string; event?: string; data: string }) => void,
  signal: AbortSignal,
) {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (!signal.aborted) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let grens;
    while ((grens = buffer.indexOf("\n\n")) >= 0) {
      const blok = buffer.slice(0, grens);
      buffer = buffer.slice(grens + 2);
      const msg: { id?: string; event?: string; data: string } = { data: "" };
      for (const regel of blok.split("\n")) {
        if (regel.startsWith(":")) continue; // commentaar, zoals de ping
        const i = regel.indexOf(":");
        const veld = i < 0 ? regel : regel.slice(0, i);
        const waarde = i < 0 ? "" : regel.slice(i + 1).replace(/^ /, "");
        if (veld === "id") msg.id = waarde;
        else if (veld === "event") msg.event = waarde;
        else if (veld === "data") msg.data += (msg.data ? "\n" : "") + waarde;
      }
      if (msg.data) onEvent(msg);
    }
  }
}

export function ZaakGesprekken({
  zaakUrl,
  zaakGesloten,
  partijUrlEinde,
  api,
}: {
  /** URL van de zaak in de Zaken API: de waarde van `aanleidingZaak`. */
  zaakUrl: string;
  zaakGesloten: boolean;
  /** Herkent de eigen deelname: de Partij-URL van de ingelogde inwoner eindigt hierop. */
  partijUrlEinde: string;
  api: ApiCall;
}) {
  const [gesprekken, setGesprekken] = useState<Gesprek[] | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, Detail>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [live, setLive] = useState<"verbinden" | "live" | "uit">("verbinden");
  const cursor = useRef<string | null>(null);

  // 1. Snapshot.
  const laad = useCallback(async () => {
    setFout(null);
    try {
      const res = await api(`${API}/gesprekken?aanleidingZaak=${encodeURIComponent(zaakUrl)}`, {
        headers: auth,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      cursor.current = res.headers.get("Feed-Cursor");
      const data = await res.json();
      // Filter ook zelf: de mock negeert queryparameters.
      const lijst: Gesprek[] = (data.results || []).filter((g: Gesprek) => g.aanleidingZaak === zaakUrl);
      lijst.sort((a, b) => b.aanvangsmomentGesprek.localeCompare(a.aanvangsmomentGesprek));
      setGesprekken(lijst);
      const eersteOpen = lijst.find((g) => !g.momentEindeGesprek);
      if (eersteOpen) setOpen(eersteOpen.url);
    } catch (err: any) {
      setFout(err?.message || "Onbekende fout");
      setGesprekken([]);
    }
  }, [api, zaakUrl]);

  useEffect(() => {
    laad();
  }, [laad]);

  // 2. Detail bij openklappen.
  const laadDetail = useCallback(
    async (g: Gesprek) => {
      if (details[g.url]) return;
      try {
        const res = await api(`${API}/gesprekken/${g.uuid}`, { headers: auth });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const d = await res.json();
        // De mock geeft voor elk uuid hetzelfde voorbeeld; val dan terug op de laatste bijdrage.
        const klopt = d.url === g.url;
        setDetails((prev) => ({
          ...prev,
          [g.url]: {
            deelnames: klopt ? d.gespreksdeelnames || [] : [],
            bijdragen: klopt
              ? d.gespreksbijdragen || []
              : g.laatsteBijdrage
                ? [g.laatsteBijdrage]
                : [],
          },
        }));
      } catch {
        setDetails((prev) => ({
          ...prev,
          [g.url]: { deelnames: [], bijdragen: g.laatsteBijdrage ? [g.laatsteBijdrage] : [] },
        }));
      }
    },
    [api, details],
  );

  useEffect(() => {
    const g = gesprekken?.find((x) => x.url === open);
    if (g) laadDetail(g);
  }, [open, gesprekken, laadDetail]);

  // Past een binnengekomen bijdrage toe (uit de stroom of uit een POST-respons).
  const voegToe = useCallback((b: Bijdrage & { gesprek: string }) => {
    setDetails((prev) => {
      const d = prev[b.gesprek];
      if (!d || d.bijdragen.some((x) => x.url === b.url)) return prev;
      return { ...prev, [b.gesprek]: { ...d, bijdragen: [...d.bijdragen, b] } };
    });
    setGesprekken((prev) =>
      prev ? prev.map((g) => (g.url === b.gesprek ? { ...g, laatsteBijdrage: b } : g)) : prev,
    );
  }, []);

  // 3. Live-stroom, met herverbinden vanaf het laatste id.
  useEffect(() => {
    if (gesprekken === null || fout) return;
    const stop = new AbortController();
    let pogingen = 0;
    const verbind = async () => {
      while (!stop.signal.aborted && pogingen < 5) {
        try {
          const headers: Record<string, string> = { ...auth, Accept: "text/event-stream" };
          if (cursor.current) headers["Last-Event-ID"] = cursor.current;
          const res = await api(`${API}/events?aanleidingZaak=${encodeURIComponent(zaakUrl)}`, {
            headers,
            signal: stop.signal,
          });
          if (!res.ok || !res.headers.get("Content-Type")?.includes("text/event-stream")) {
            throw new Error(`HTTP ${res.status}`);
          }
          setLive("live");
          pogingen = 0;
          await leesStroom(
            res,
            ({ id, data }) => {
              if (id) cursor.current = id;
              let ev: any;
              try {
                ev = JSON.parse(data);
              } catch {
                return;
              }
              const commit = ev.data || {};
              if (ev.type === "nl.vng.gesprekken.gespreksbijdrage.aangemaakt" && commit.resourceData) {
                voegToe(commit.resourceData);
              } else if (ev.type === "nl.vng.gesprekken.gesprek.beeindigd" && commit.patch) {
                setGesprekken((prev) =>
                  prev ? prev.map((g) => (g.url === ev.subject ? { ...g, ...commit.patch } : g)) : prev,
                );
              } else if (ev.type === "nl.vng.gesprekken.gesprek.aangemaakt" && commit.resourceData) {
                const nieuw = commit.resourceData as Gesprek;
                setGesprekken((prev) =>
                  prev && !prev.some((g) => g.url === nieuw.url) ? [nieuw, ...prev] : prev,
                );
              }
              // Onbekende types slaat de client over (zie de spec).
            },
            stop.signal,
          );
        } catch {
          if (stop.signal.aborted) return;
        }
        pogingen += 1;
        setLive("verbinden");
        await new Promise((r) => setTimeout(r, 1000 * 2 ** pogingen));
      }
      if (!stop.signal.aborted) setLive("uit");
    };
    verbind();
    return () => stop.abort();
  }, [gesprekken === null, fout, api, zaakUrl, voegToe]);

  const openLijst = useMemo(() => (gesprekken || []).filter((g) => !g.momentEindeGesprek), [gesprekken]);
  const geslotenLijst = useMemo(() => (gesprekken || []).filter((g) => g.momentEindeGesprek), [gesprekken]);

  const renderLijst = (lijst: Gesprek[], leeg: string) =>
    lijst.length === 0 ? (
      <p className="gesprekken__leeg">{leeg}</p>
    ) : (
      <ul className="gesprekken__lijst">
        {lijst.map((g) => (
          <GesprekItem
            key={g.url}
            gesprek={g}
            detail={details[g.url]}
            open={open === g.url}
            onToggle={() => setOpen(open === g.url ? null : g.url)}
            partijUrlEinde={partijUrlEinde}
            magSchrijven={!zaakGesloten && !g.momentEindeGesprek}
            api={api}
            onVerstuurd={voegToe}
          />
        ))}
      </ul>
    );

  return (
    <section className="section gesprekken" aria-labelledby="gesprekken-titel">
      <div className="gesprekken__kop">
        <h2 id="gesprekken-titel">Mijn Gesprekken</h2>
        {gesprekken && !fout && (
          <span className={`live-status live-status--${live}`} role="status">
            <span className="live-status__dot" aria-hidden="true" />
            {live === "live" ? "Live" : live === "verbinden" ? "Verbinden…" : "Niet live"}
          </span>
        )}
      </div>

      {gesprekken === null ? (
        <div className="data-status data-status--loading" role="status" aria-live="polite">
          <span className="data-spinner" aria-hidden="true" />
          <span>Gesprekken worden geladen…</span>
        </div>
      ) : fout ? (
        <div className="data-status data-status--error" role="alert">
          <div className="data-status__body">
            <strong>Gesprekken konden niet worden geladen</strong>
            <span className="data-status__detail">{fout}</span>
          </div>
          <button type="button" className="button-primary" onClick={laad}>
            Opnieuw proberen
          </button>
        </div>
      ) : zaakGesloten ? (
        <Tabs.Root defaultValue="gesloten" className="tabs">
          <Tabs.List className="tabs__list">
            <Tabs.Trigger value="gesloten">Gesloten</Tabs.Trigger>
            <Tabs.Indicator className="tabs__indicator" />
          </Tabs.List>
          <Tabs.Content value="gesloten">
            {renderLijst(gesprekken, "U heeft op dit moment geen gesprekken die gesloten zijn.")}
          </Tabs.Content>
        </Tabs.Root>
      ) : (
        <Tabs.Root defaultValue="open" className="tabs">
          <Tabs.List className="tabs__list">
            <Tabs.Trigger value="open">Open</Tabs.Trigger>
            <Tabs.Trigger value="gesloten">Gesloten</Tabs.Trigger>
            <Tabs.Indicator className="tabs__indicator" />
          </Tabs.List>
          <Tabs.Content value="open">
            {renderLijst(openLijst, "U heeft op dit moment geen open gesprekken over deze zaak.")}
          </Tabs.Content>
          <Tabs.Content value="gesloten">
            {renderLijst(geslotenLijst, "U heeft op dit moment geen gesprekken die gesloten zijn.")}
          </Tabs.Content>
        </Tabs.Root>
      )}
    </section>
  );
}

function GesprekItem({
  gesprek: g,
  detail,
  open,
  onToggle,
  partijUrlEinde,
  magSchrijven,
  api,
  onVerstuurd,
}: {
  gesprek: Gesprek;
  detail?: Detail;
  open: boolean;
  onToggle: () => void;
  partijUrlEinde: string;
  magSchrijven: boolean;
  api: ApiCall;
  onVerstuurd: (b: Bijdrage & { gesprek: string }) => void;
}) {
  const [tekst, setTekst] = useState("");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const eindeRef = useRef<HTMLDivElement>(null);
  const panelId = `gesprek-${g.uuid}`;

  const deelnames = detail?.deelnames || [];
  const mijnDeelname = deelnames.find((d) => d.type === "partij" && d.partij?.endsWith(partijUrlEinde));
  const naamVan = (url: string) => deelnames.find((d) => d.url === url)?.naam || "Gemeente";
  const isMijn = (b: Bijdrage) => !!mijnDeelname && b.verzender === mijnDeelname.url;

  const aantal = detail?.bijdragen.length || 0;
  useEffect(() => {
    if (open && aantal) eindeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open, aantal]);

  async function verstuur(e: React.FormEvent) {
    e.preventDefault();
    const t = tekst.trim();
    if (!t || !mijnDeelname) return;
    setBezig(true);
    setFout(null);
    try {
      const res = await api(`${API}/gespreksbijdragen`, {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({
          gesprek: g.url,
          tekstGespreksBijdrage: t,
          verzender: { gespreksdeelname: mijnDeelname.url },
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const b = await res.json();
      // Meestal is de bijdrage al via de stroom binnen; voegToe ontdubbelt op url.
      if (b?.url && b.gesprek === g.url) onVerstuurd(b);
      setTekst("");
    } catch (err: any) {
      setFout(`Versturen is niet gelukt (${err?.message || "onbekende fout"}). Probeer het opnieuw.`);
    } finally {
      setBezig(false);
    }
  }

  return (
    <li className={`gesprek${open ? " gesprek--open" : ""}`}>
      <button
        type="button"
        className="gesprek__kop"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="gesprek__titels">
          <span className="gesprek__onderwerp">{g.gespreksonderwerp}</span>
          <span className="gesprek__gestart">Gestart op: {datum(g.aanvangsmomentGesprek)}</span>
        </span>
        <Icon id="icon-chevron-down" className="icon gesprek__chevron" />
      </button>

      {open && (
        <div className="gesprek__paneel" id={panelId}>
          {!detail ? (
            <p className="gesprekken__leeg">Berichten worden geladen…</p>
          ) : (
            <ol className="chatlog" aria-label={`Berichten in ${g.gespreksonderwerp}`}>
              {detail.bijdragen.map((b) => {
                const mijn = isMijn(b);
                return (
                  <li key={b.url} className={`bijdrage ${mijn ? "bijdrage--mijn" : "bijdrage--gemeente"}`}>
                    <span className="bijdrage__afzender">{mijn ? "Jij" : naamVan(b.verzender)}</span>
                    <div className="bijdrage__ballon">{b.tekstGespreksBijdrage || b.tekstFragment}</div>
                    <span className="bijdrage__tijd">
                      {b.automatisch && <span className="bijdrage__auto">Automatisch bericht · </span>}
                      <time dateTime={b.leveringsmoment}>{moment(b.leveringsmoment)}</time>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          <div ref={eindeRef} />

          {g.momentEindeGesprek ? (
            <p className="gesprek__gesloten">Dit gesprek is gesloten op {datum(g.momentEindeGesprek)}.</p>
          ) : magSchrijven && mijnDeelname ? (
            <form className="composer" onSubmit={verstuur}>
              <label className="visually-hidden" htmlFor={`${panelId}-tekst`}>
                Schrijf uw bericht
              </label>
              <textarea
                id={`${panelId}-tekst`}
                className="composer__tekst"
                placeholder="Schrijf uw bericht"
                rows={1}
                maxLength={5000}
                value={tekst}
                onChange={(e) => setTekst(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <button
                type="submit"
                className="composer__verstuur"
                aria-label="Verstuur bericht"
                disabled={bezig || !tekst.trim()}
              >
                <Icon id="icon-send" />
              </button>
            </form>
          ) : null}
          {fout && (
            <p className="composer__fout" role="alert">
              {fout}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
