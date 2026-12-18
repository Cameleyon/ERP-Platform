import { useEffect, useState } from "react"
import { apiGet } from "../../api/client"
import { useI18n } from "../../i18n/I18nContext"
import { conversionRate } from "../../utils/acquisitionMetrics"

type Channel = "GOOGLE" | "META" | "UNATTRIBUTED"
type Row = { channel: Channel; visits: number; uniqueVisitors: number; signupPageViews: number;
  submitted: number; completed: number; convertedVisitors: number }
type Overview = { trackingConfigured: boolean; attributionSince: string | null; channels: Row[] }
type Props = { startDate: string; endDate: string; refreshToken: string }

export default function AcquisitionAnalyticsSection({ startDate, endDate, refreshToken }: Props) {
  const { language } = useI18n()
  const key = `${startDate}:${endDate}:${refreshToken}`
  const [result, setResult] = useState<{ key: string; data: Overview | null; failed: boolean } | null>(null)
  const loading = result?.key !== key
  const data = loading ? null : result?.data
  const text = {
    en: {
      title: "Acquisition channel performance", channel: "Channel", visits: "Visits", unique: "Unique browsers",
      signup: "Signup views", submitted: "Forms submitted", completed: "Confirmed signups",
      visitorRate: "Visitor conversion", formRate: "Signup completion",
      unknown: "Unattributed", unknownShort: "Unknown", loading: "Loading acquisition statistics...", error: "Acquisition statistics unavailable.",
      missing: "No channel attribution recorded yet.", disabled: "Visit tracking is not configured.",
      since: "First attributed activity:", note: "ERP-measured traffic, not ad network reports. Source is inferred from campaign links or click markers; traffic may include organic referrals. Unattributed includes older visits and unknown sources.",
      rates: "Visitor conversion: distinct browsers with a confirmed signup and a visit in the same channel and selected period, divided by unique browsers. Signup completion: confirmed attempts divided by submitted attempts, grouped by first submission (UTC), including later confirmations. Browsers may appear in more than one channel.",
    },
    fr: {
      title: "Performance par canal d’acquisition", channel: "Canal", visits: "Visites", unique: "Navigateurs uniques",
      signup: "Vues d’inscription", submitted: "Formulaires envoyés", completed: "Inscriptions confirmées",
      visitorRate: "Conversion visiteurs", formRate: "Finalisation des inscriptions",
      unknown: "Non attribué", unknownShort: "Non attribué", loading: "Chargement des statistiques d’acquisition...", error: "Statistiques d’acquisition indisponibles.",
      missing: "Aucune attribution de canal enregistrée.", disabled: "Le suivi des visites n’est pas configuré.",
      since: "Première activité attribuée :", note: "Trafic mesuré par l’ERP, distinct des rapports publicitaires. La source est déduite des liens de campagne ou des marqueurs de clic; le trafic peut être organique. Les visites anciennes et les sources inconnues sont non attribuées.",
      rates: "Conversion visiteurs : navigateurs distincts ayant une inscription confirmée et une visite dans le même canal et la période sélectionnée, divisés par les navigateurs uniques. Finalisation : tentatives confirmées divisées par les tentatives soumises, regroupées par premier envoi (UTC), y compris les confirmations ultérieures. Un navigateur peut figurer dans plusieurs canaux.",
    },
    es: {
      title: "Rendimiento por canal de adquisición", channel: "Canal", visits: "Visitas", unique: "Navegadores únicos",
      signup: "Vistas de registro", submitted: "Formularios enviados", completed: "Registros confirmados",
      visitorRate: "Conversión de visitantes", formRate: "Finalización del registro",
      unknown: "Sin atribución", unknownShort: "Sin fuente", loading: "Cargando estadísticas de adquisición...", error: "Estadísticas de adquisición no disponibles.",
      missing: "Todavía no hay atribución de canales.", disabled: "El seguimiento de visitas no está configurado.",
      since: "Primera actividad atribuida:", note: "Tráfico medido por el ERP, distinto de los informes publicitarios. La fuente se deduce de enlaces de campaña o marcadores de clic; el tráfico puede ser orgánico. Las visitas anteriores y las fuentes desconocidas no tienen atribución.",
      rates: "Conversión de visitantes: navegadores distintos con un registro confirmado y una visita en el mismo canal y período seleccionado, divididos entre los navegadores únicos. Finalización: intentos confirmados divididos entre los intentos enviados, agrupados por el primer envío (UTC), incluidas confirmaciones posteriores. Un navegador puede aparecer en varios canales.",
    },
  }[language]

  useEffect(() => {
    let cancelled = false
    apiGet<Overview>(`/admin/analytics/acquisition?${new URLSearchParams({ startDate, endDate })}`)
      .then(value => { if (!cancelled) setResult({ key, data: value, failed: false }) })
      .catch(() => { if (!cancelled) setResult({ key, data: null, failed: true }) })
    return () => { cancelled = true }
  }, [key, startDate, endDate])

  const number = new Intl.NumberFormat(language)
  const percent = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 })
  const rate = (numerator: number, denominator: number) => {
    const value = conversionRate(numerator, denominator)
    return value === null ? "—" : percent.format(value)
  }
  const labels: Record<Channel, string> = { GOOGLE: "Google", META: "Meta", UNATTRIBUTED: text.unknown }
  const metrics: { label: string; value: (row: Row) => string }[] = [
    { label: text.visits, value: row => number.format(row.visits) },
    { label: text.unique, value: row => number.format(row.uniqueVisitors) },
    { label: text.signup, value: row => number.format(row.signupPageViews) },
    { label: text.submitted, value: row => number.format(row.submitted) },
    { label: text.completed, value: row => number.format(row.completed) },
    { label: text.visitorRate, value: row => rate(row.convertedVisitors, row.uniqueVisitors) },
    { label: text.formRate, value: row => rate(row.completed, row.submitted) },
  ]
  return (
    <section className="signup-analytics acquisition-analytics" aria-labelledby="acquisition-title">
      <h3 id="acquisition-title">{text.title}</h3>
      {loading ? <p role="status">{text.loading}</p> : result?.failed ? <p role="alert" className="error">{text.error}</p> : data && <>
        {!data.trackingConfigured && <p role="status">{text.disabled}</p>}
        <p className="platform-analytics-note">{data.attributionSince
          ? `${text.since} ${new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(data.attributionSince))}`
          : text.missing}</p>
        <div className="platform-analytics-table acquisition-table" tabIndex={0} role="region" aria-label={text.title}>
          <table className="acquisition-desktop-table">
            <thead><tr>{[text.channel, ...metrics.map(metric => metric.label)].map(label =>
              <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{data.channels.map(row => <tr key={row.channel}>
              <th scope="row">{labels[row.channel]}</th>
              {metrics.map(metric => <td key={metric.label}>{metric.value(row)}</td>)}
            </tr>)}</tbody>
          </table>
          <table className="acquisition-mobile-table">
            <thead><tr><th scope="col">{text.channel}</th>{data.channels.map(row =>
              <th scope="col" key={row.channel} title={labels[row.channel]}>{row.channel === "UNATTRIBUTED" ? text.unknownShort : labels[row.channel]}</th>)}</tr></thead>
            <tbody>{metrics.map(metric => <tr key={metric.label}>
              <th scope="row">{metric.label}</th>{data.channels.map(row =>
                <td key={row.channel}>{metric.value(row)}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
        <p className="platform-analytics-note">{text.note}</p>
        <p className="platform-analytics-note">{text.rates}</p>
      </>}
    </section>
  )
}
