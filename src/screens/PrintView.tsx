import { JOB_LABELS, type Estimate, type Project } from '../engine';
import type { ExportMode } from '../export/excel';
import { money, num } from '../ui/ui';

/** Hidden on screen; shown by print CSS ("Print / Save as PDF"). */
export default function PrintView({ project: p, est, mode }: { project: Project; est: Estimate; mode: ExportMode }) {
  const client = mode === 'client';
  const s = est.summary;
  const lines = est.lines.filter((l) => l.include);
  const scale = client && s.materialsIncluded && est.totals.taxableBuy > 0 ? s.client.materials / est.totals.taxableBuy : 1;
  return (
    <div className="print-only">
      <h1 style={{ fontSize: '16pt', fontWeight: 700 }}>{JOB_LABELS[p.inputs.jobType]} Estimate{client ? '' : ' (INTERNAL)'}</h1>
      <p>{p.name} - {p.versionLabel} · {new Date().toLocaleDateString()}</p>
      <p>{p.clientName} {p.clientPhone} {p.clientEmail}<br />{p.address}</p>
      <h2>Summary</h2>
      <table><tbody>
        {client ? (
          <>
            <tr><td>Labor{s.permits > 0 ? ' & fees' : ''}</td><td>{money(s.client.labor)}</td></tr>
            {s.materialsIncluded && <tr><td>Materials (incl. tax)</td><td>{money(s.client.materials)}</td></tr>}
            {s.client.changeOrders > 0 && <tr><td>Approved change orders</td><td>{money(s.client.changeOrders)}</td></tr>}
          </>
        ) : (
          <>
            <tr><td>Labor</td><td>{money(s.labor)}</td></tr><tr><td>Subcontractors</td><td>{money(s.subs)}</td></tr><tr><td>Permits / fees</td><td>{money(s.permits)}</td></tr>
            <tr><td>Overhead</td><td>{money(s.overhead)}</td></tr><tr><td>Profit</td><td>{money(s.profit)}</td></tr><tr><td>Contingency</td><td>{money(s.contingency)}</td></tr>
            {s.minChargeAdj > 0 && <tr><td>Minimum charge adjustment</td><td>{money(s.minChargeAdj)}</td></tr>}
            <tr><td><b>Labor price</b></td><td><b>{money(s.laborPrice)}</b></td></tr>
            {s.materialsIncluded && <><tr><td>Materials subtotal</td><td>{money(s.materialsBuy)}</td></tr><tr><td>Sales tax</td><td>{money(s.tax)}</td></tr>
            <tr><td>Markup</td><td>{money(s.materialsMarkup)}</td></tr><tr><td><b>Materials price</b></td><td><b>{money(s.materialsPrice)}</b></td></tr></>}
            {s.changeOrders > 0 && <tr><td>Approved change orders</td><td>{money(s.changeOrders)}</td></tr>}
          </>
        )}
        <tr><td><b>{s.agreed ? 'FINAL AGREED TOTAL' : 'TOTAL'}</b></td><td><b>{money(s.grand)}</b></td></tr>
        {s.agreed && s.discount > 0.005 && <tr><td>Original quote {money(s.quoted)} · discount</td><td>{money(-s.discount)}</td></tr>}
        {!s.materialsIncluded && <tr><td><i>Materials are purchased by the homeowner from the list below (est. incl. tax, not included above)</i></td><td><i>{money(s.clientMaterials)}</i></td></tr>}
      </tbody></table>
      <h2>Payment schedule</h2>
      <table><tbody>{s.schedule.map((x, k) => <tr key={k}><td>{x.label} ({x.pct}%)</td><td>{money(x.amount)}</td></tr>)}</tbody></table>
      <h2>{s.materialsIncluded ? 'Materials' : 'Materials list (purchased by homeowner, not included in price)'}</h2>
      <table>
        <thead><tr>
          <th>#</th><th>Section</th><th>Material</th><th>Qty to buy</th><th>Unit</th><th>Unit price</th><th>Cost</th>
          {!client && <><th>Buffer %</th><th>Cost if returned</th><th>Price basis</th></>}
          <th>Reason for use</th>
        </tr></thead>
        <tbody>
          {lines.map((l, k) => (
            <tr key={l.id}>
              <td>{k + 1}</td><td>{l.sectionLabel}</td><td>{l.name}</td><td>{num(l.qtyToBuy)}</td><td>{l.unit}</td>
              <td>{money(l.price * scale)}</td><td>{money(l.costToBuy * scale)}</td>
              {!client && <><td>{Math.round(l.buffer * 100)}%</td><td>{money(l.costIfReturned)}</td><td>{l.priceBasis} ({l.priceDate})</td></>}
              <td>{l.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Assumptions</h2><ul>{est.assumptions.map((a, k) => <li key={k}>{a}</li>)}</ul>
      <h2>Exclusions</h2><ul>{est.exclusions.map((a, k) => <li key={k}>{a}</li>)}</ul>
      {est.warnings.length > 0 && <><h2>Notes</h2><ul>{est.warnings.map((a, k) => <li key={k}>{a}</li>)}</ul></>}
    </div>
  );
}
